"""Follow counts and private, participant-scoped message queries."""
from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import and_, case, func, or_, select, update
from sqlalchemy.orm import defer

from app.models.entities import Account, AccountProfile
from app.models.forum import ForumFollow, ForumMessage
from app.services.accounts import lock_account, now_utc
from app.services.admin import stamp
from app.services.forum import clean, page, person, require_identity


def follow_counts(db, user_id):
    follower_count = db.scalar(select(func.count()).select_from(ForumFollow).where(ForumFollow.followed_id == user_id))
    following_count = db.scalar(select(func.count()).select_from(ForumFollow).where(ForumFollow.follower_id == user_id))
    return {'followers': follower_count, 'following_count': following_count}


def lock_members(db, actor, peer):
    if actor == peer:
        raise HTTPException(422, '请选择其他社区成员。')
    for member in sorted((actor, peer)):
        lock_account(db, member)
    require_identity(db, actor)
    require_identity(db, peer)


def members(db, viewer, offset, limit):
    statement = select(Account, AccountProfile).join(
        ForumFollow, ForumFollow.followed_id == Account.id
    ).outerjoin(AccountProfile, AccountProfile.account_id == Account.id).options(
        defer(Account.password_hash), defer(AccountProfile.avatar), defer(AccountProfile.email)
    ).where(ForumFollow.follower_id == viewer).order_by(Account.username, Account.id)
    rows, next_offset = page(statement, db, offset, limit)
    return {'items': [person(account, profile) for account, profile in rows], 'next_offset': next_offset}


def unread_count(db, viewer):
    return db.scalar(select(func.count()).select_from(ForumMessage).where(
        ForumMessage.recipient_id == viewer, ForumMessage.read_at.is_(None)))


def pair(viewer, peer):
    row = ForumMessage
    return or_(and_(row.sender_id == viewer, row.recipient_id == peer),
               and_(row.sender_id == peer, row.recipient_id == viewer))


def inbox(db, viewer, offset, limit):
    row = ForumMessage
    peer = case((row.sender_id == viewer, row.recipient_id), else_=row.sender_id)
    unread = case((and_(row.recipient_id == viewer, row.read_at.is_(None)), 1), else_=0)
    messages = select(
        peer.label('peer'), row.created_at, row.id,
        func.substr(row.body, 1, 90).label('preview'),
        func.sum(unread).over(partition_by=peer).label('unread'),
        func.row_number().over(partition_by=peer, order_by=(row.created_at.desc(), row.id.desc())).label('rank'),
    ).where(or_(row.sender_id == viewer, row.recipient_id == viewer)).subquery()
    statement = select(Account, AccountProfile, messages.c.created_at, messages.c.preview, messages.c.unread).join(
        messages, messages.c.peer == Account.id
    ).outerjoin(AccountProfile, AccountProfile.account_id == Account.id).options(
        defer(Account.password_hash), defer(AccountProfile.avatar), defer(AccountProfile.email)
    ).where(messages.c.rank == 1).order_by(messages.c.created_at.desc(), messages.c.id.desc())
    rows, next_offset = page(statement, db, offset, limit)
    return {'items': [{'person': person(account, profile), 'preview': preview, 'unread': count,
                       'created_at': stamp(created_at)} for account, profile, created_at, preview, count in rows],
            'next_offset': next_offset}


def message(row, viewer):
    return {'id': row.id, 'body': row.body, 'own': row.sender_id == viewer, 'created_at': stamp(row.created_at)}


def anchor(db, viewer, peer, message_id):
    row = db.scalar(select(ForumMessage).where(ForumMessage.id == message_id, pair(viewer, peer)))
    if row is None:
        raise HTTPException(404, '该私信不存在。')
    return row


def history(db, viewer, peer, before, limit):
    row = ForumMessage
    statement = select(row).where(pair(viewer, peer))
    if before:
        cursor = anchor(db, viewer, peer, before)
        statement = statement.where(or_(row.created_at < cursor.created_at,
            and_(row.created_at == cursor.created_at, row.id < cursor.id)))
    rows = db.scalars(statement.order_by(row.created_at.desc(), row.id.desc()).limit(limit + 1)).all()
    return {'items': [message(row, viewer) for row in reversed(rows[:limit])],
            'next_before': rows[limit-1].id if len(rows) > limit else None}


def send(db, viewer, peer, body, nonce):
    lock_members(db, viewer, peer)
    body = clean(body)
    row = db.scalar(select(ForumMessage).where(ForumMessage.sender_id == viewer, ForumMessage.nonce == nonce))
    if row is not None:
        if row.recipient_id != peer or row.body != body:
            raise HTTPException(409, '这条发送请求已使用，请刷新后重试。')
        return message(row, viewer)
    now = now_utc()
    recent = db.scalar(select(func.count()).select_from(ForumMessage).where(
        ForumMessage.sender_id == viewer, ForumMessage.created_at >= now - timedelta(minutes=1)))
    if recent >= 12:
        raise HTTPException(429, '发送太频繁，请稍后再试。')
    row = ForumMessage(sender_id=viewer, recipient_id=peer, nonce=nonce, body=body, created_at=now)
    db.add(row)
    db.flush()
    return message(row, viewer)


def mark_seen(db, viewer, peer, through):
    cursor = anchor(db, viewer, peer, through)
    row = ForumMessage
    db.execute(update(row).where(row.sender_id == peer, row.recipient_id == viewer, row.read_at.is_(None),
        or_(row.created_at < cursor.created_at, and_(row.created_at == cursor.created_at, row.id <= through))
    ).values(read_at=now_utc()))
