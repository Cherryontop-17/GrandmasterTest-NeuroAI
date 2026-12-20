from grandmaster.chunks import aggregate_chunks, position_chunk_stats, relations
from grandmaster.scoring import parse_placement


def test_relations_defence_and_proximity():
    # white king g1, rook f1 (adjacent + defended), pawn a2 isolated, black king e8
    rel = relations(parse_placement("4k3/8/8/8/8/8/P7/5RK1"))
    g1, f1, a2, e8 = 6, 5, 8, 60
    assert f1 in rel[g1] and g1 in rel[f1]
    assert rel[a2] == set() and rel[e8] == set()


def test_position_stats_and_aggregate():
    target = parse_placement("4k3/8/8/8/8/8/P7/5RK1")
    pred = parse_placement("8/8/8/8/8/8/8/5RK1")  # missed both isolated pieces (pawn, black king)
    s = position_chunk_stats(target, pred)
    assert s["chunked_recall"] == 1.0 and s["isolated_recall"] == 0.0
    agg = aggregate_chunks([s, s], b=50)
    assert agg["chunked"]["mean"] == 1.0 and agg["isolated"]["mean"] == 0.0
    assert agg["coherence"]["mean"] is None or -1 <= agg["coherence"]["mean"] <= 1
