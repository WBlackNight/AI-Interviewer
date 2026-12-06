from uuid import uuid4

from app.models.entities import AccountDetails
from tests.auth_helpers import register
from tests.test_accounts import PASSWORD, auth, users
from tests.test_forum import BASE, identity, publish
from tests.test_ws_recovery import api


def message(body):
    return {'body': body, 'nonce': uuid4().hex}


def test_public_bio_is_opt_in_and_only_editable_by_its_owner(users):
    client, factory, owner, other = users
    owner_id = owner['account']['id']
    with factory.begin() as db:
        db.add(AccountDetails(account_id=owner_id, bio='账户中心私人简介'))
    path = BASE + '/users/me/bio'
    assert client.put(path, json={'bio': '公开介绍'}).status_code == 401
    assert client.put(path, json={'bio': '公开介绍'}, headers=auth(owner)).status_code == 409
    identity(client, owner)
    identity(client, other)
    profile_url = BASE + '/users/' + owner_id
    assert client.get(profile_url).json()['bio'] == ''
    assert client.put(path, json={'bio': '  准备 Java 面试  '}, headers=auth(owner)).json()['bio'] == '准备 Java 面试'
    assert client.put(path, json={'bio': '我的另一段文字'}, headers=auth(other)).status_code == 200
    assert client.put(path, json={'bio': '字' * 161}, headers=auth(owner)).status_code == 422
    assert client.get(profile_url).json()['bio'] == '准备 Java 面试'
    assert client.put(path, json={'bio': ''}, headers=auth(owner)).json()['bio'] == ''
    assert client.get(profile_url).json()['bio'] == ''


def test_follow_is_idempotent_and_personalizes_the_feed(users):
    client, _, viewer, author = users
    for user in (viewer, author):
        identity(client, user)
    peer = author['account']['id']
    path = BASE + '/users/' + peer + '/follow'
    post = publish(client, author)
    publish(client, viewer, title='自己的内容')
    assert client.get(BASE + '/posts?filter=following').status_code == 401
    assert client.put(path).status_code == 401
    assert client.put(BASE + '/users/' + viewer['account']['id'] + '/follow', headers=auth(viewer)).status_code == 422
    for _ in range(2):
        result = client.put(path, headers=auth(viewer))
        assert result.status_code == 200 and result.json()['followers'] == 1
    assert client.get(BASE + '/users/' + peer, headers=auth(viewer)).json()['followed']
    assert [row['id'] for row in client.get(BASE + '/posts?filter=following', headers=auth(viewer)).json()['items']] == [post]
    assert client.get(BASE + '/following', headers=auth(viewer)).json()['items'][0]['id'] == peer
    assert client.delete(path, headers=auth(viewer)).json()['followers'] == 0
    assert client.get(BASE + '/posts?filter=following', headers=auth(viewer)).json()['items'] == []


def test_messages_are_private_idempotent_and_marked_read_through_visible_cursor(users):
    client, _, sender, recipient = users
    third = register(client, json={'username': 'third_user', 'password': PASSWORD}).json()
    for user in (sender, recipient, third):
        identity(client, user)
    sender_id, recipient_id = sender['account']['id'], recipient['account']['id']
    to_peer = BASE + '/messages/' + recipient_id
    from_peer = BASE + '/messages/' + sender_id
    payload = message('只发送给参与者的练习建议')
    assert client.get(BASE + '/messages').status_code == 401
    first = client.post(to_peer, json=payload, headers=auth(sender))
    assert first.status_code == 201, first.text
    first_id = first.json()['id']
    assert client.post(to_peer, json=payload, headers=auth(sender)).json()['id'] == first_id
    assert client.post(to_peer, json={**payload, 'body': '更改后的内容'}, headers=auth(sender)).status_code == 409
    second = client.post(to_peer, json=message('后续补充'), headers=auth(sender)).json()['id']
    assert client.get(BASE + '/messages', headers=auth(third)).json()['items'] == []
    assert client.get(from_peer, params={'before': second}, headers=auth(third)).status_code == 404
    assert client.post(from_peer + '/read', json={'through': second}, headers=auth(third)).status_code == 404
    inbox = client.get(BASE + '/messages', headers=auth(recipient)).json()['items'][0]
    assert inbox['person']['id'] == sender_id and inbox['unread'] == 2 and inbox['preview'] == '后续补充'
    recent = client.get(from_peer, params={'limit': 1}, headers=auth(recipient)).json()
    assert recent['next_before'] == second and recent['items'][0]['id'] == second
    earlier = client.get(from_peer, params={'before': second}, headers=auth(recipient)).json()
    assert [item['id'] for item in earlier['items']] == [first_id]
    assert client.post(from_peer + '/read', json={'through': first_id}, headers=auth(recipient)).json()['unread'] == 1
    assert client.post(from_peer + '/read', json={'through': second}, headers=auth(recipient)).json()['unread'] == 0
    assert client.get(BASE + '/context', headers=auth(recipient)).json()['viewer']['unread'] == 0
    assert client.get(BASE + '/search', params={'q': payload['body']}).json()['posts']['items'] == []
    assert client.request('DELETE', '/api/account', json={'password': PASSWORD}, headers=auth(sender)).status_code == 200
    assert client.get(BASE + '/messages', headers=auth(recipient)).json()['items'] == []
