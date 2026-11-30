package risk

import "testing"

func TestComputeScoreAndGrades(t *testing.T) {
	if got := ComputeScore(0, 0, 0, 0); got != 100 {
		t.Fatalf("expected 100, got %d", got)
	}
	if got := GradeForScore(100); got != "A+" {
		t.Fatalf("expected A+, got %s", got)
	}
	if got := ComputeScore(1, 1, 1, 1); got != 41 {
		t.Fatalf("expected 41, got %d", got)
	}
	if got := GradeForScore(41); got != "F" {
		t.Fatalf("expected F, got %s", got)
	}
	if got := ComputeScore(5, 0, 0, 0); got != 0 {
		t.Fatalf("expected clamped 0, got %d", got)
	}
}

func TestEvaluateTrustGuard(t *testing.T) {
	clean := Evaluate(0, 0, 1, 1, 80)
	if !clean.PassedGuard || clean.Score != 89 || clean.Grade != "A" {
		t.Fatalf("unexpected clean scorecard: %+v", clean)
	}

	// Even if score clears threshold, any Critical finding fails PassedGuard
	crit := Evaluate(1, 0, 0, 0, 60)
	if crit.PassedGuard {
		t.Fatalf("critical finding must fail PassedGuard even when score=%d", crit.Score)
	}
}

func TestFormatUGNOTAndRules(t *testing.T) {
	if got := FormatUGNOT(2500000); got != "2.500000 GNOT" {
		t.Fatalf("unexpected format: %s", got)
	}
	if got := FormatUGNOT(3000000); got != "3 GNOT" {
		t.Fatalf("unexpected whole format: %s", got)
	}
	if rules := CanonicalRules(); len(rules) != 8 {
		t.Fatalf("expected 8 canonical rules, got %d", len(rules))
	}
}
