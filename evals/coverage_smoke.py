"""公开覆盖与来源HTTP冒烟；隔离服务、重启一致，不调用供应商或修改题库。"""
import argparse
import json
from pathlib import Path
import tempfile

from smoke_e2e import BACKEND, Server, request
from practice_smoke import denied


def main():
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('--json-out', type=Path); args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='.smoke-coverage-', dir=BACKEND) as directory:
        server = Server(Path(directory).resolve() / 'coverage.sqlite3')
        try:
            server.start()
            result = request(server.base, '/api/catalog/coverage')
            counts = result['counts']
            themes = result['themes']
            sources = result['sources']
            assert counts['all'] == counts['knowledge'] + counts['coding']
            assert counts['all'] == sum(role['total'] for role in result['roles'])
            assert counts['all'] == sum(source['count'] for source in sources)
            assert counts['unregistered'] == 0 and counts['unmapped'] == 0
            assert sources and all(source['registered'] for source in sources)
            assert counts['not_reference_checked'] == sum(source['count'] for source in sources
                                                          if source['review_state'] != 'reference_checked')
            knowledge_themes = [row for row in themes if not row['coding_only']]
            assert counts['knowledge_themes'] == len(knowledge_themes)
            assert all(not row['missing_difficulties'] for row in themes if row['coding_only'])
            assert counts['missing_cells'] == sum(len(row['missing_difficulties']) for row in knowledge_themes)
            assert counts['under_two_questions'] == sum(row['knowledge'] < 2 for row in knowledge_themes)
            assert 'answer_points' not in str(result) and 'testcases' not in str(result)
            for role in result['roles']:
                scoped = request(server.base, '/api/catalog/coverage?position=' + role['id'])
                scoped_themes = [row for row in themes if row['position'] == role['id']]
                assert scoped['roles'] == [role] and scoped['themes'] == scoped_themes
                assert scoped['counts']['all'] == role['total']
                assert scoped['counts']['missing_cells'] == sum(len(row['missing_difficulties'])
                                                               for row in scoped_themes)
                assert scoped['corpus_sha256'] == result['corpus_sha256']
            denied(server.base, '/api/catalog/coverage?position=missing', status=404)
            server.restart()
            assert request(server.base, '/api/catalog/coverage') == result
            assert request(server.base, '/api/health')['question_count'] == counts['all']
            assert not request(server.base, '/api/diagnostics/llm')['llm_configured']
        finally: server.stop()
    evidence = {'result': 'passed', 'synthetic_only': True, 'external_model_calls': 0,
        'active_questions': counts['all'], 'missing_knowledge_difficulty_cells': counts['missing_cells'],
        'scope_and_global_version': True, 'source_review_states_explicit': True,
        'public_fields_only': True, 'restart_consistent': True}
    if args.json_out:
        args.json_out.parent.mkdir(parents=True, exist_ok=True)
        args.json_out.write_text(json.dumps(evidence, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(evidence, ensure_ascii=False))


if __name__ == '__main__': main()
