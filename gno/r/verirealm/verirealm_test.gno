package verirealm

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
)

func TestSubmitAuditAndTrustGate(cur realm, t *testing.T) {
	auditor := testutils.TestAddress("auditor1")
	peer := testutils.TestAddress("peer1")

	testing.SetRealm(testing.NewUserRealm(auditor))
	id := SubmitAudit(
		cross(cur),
		"gno.land/r/sys/users",
		"sha256:9f86d081884c7d65",
		0, 0, 0, 1,
		"GNO-07",
		"Clean v1.0.0-rc.0 capability hygiene; 1 low telemetry recommendation.",
	)
	if id != 1 {
		t.Fatalf("expected audit ID 1, got %d", id)
	}

	score, grade, crit, found := LatestScore("gno.land/r/sys/users")
	if !found || score != 97 || grade != "A+" || crit != 0 {
		t.Fatalf("unexpected score: %d %s %d %v", score, grade, crit, found)
	}
	if !IsTrusted("gno.land/r/sys/users", 90) {
		t.Fatalf("expected realm to pass IsTrusted(..., 90)")
	}

	testing.SetRealm(testing.NewUserRealm(peer))
	EndorseAudit(cross(cur), id)

	home := Render("")
	if !strings.Contains(home, "gno.land/r/sys/users") || !strings.Contains(home, "VERIFIED A+") {
		t.Fatalf("expected leaderboard markdown in Render(\"\"), got: %s", home)
	}
	detail := Render("realm/gno.land/r/sys/users")
	if !strings.Contains(detail, "sha256:9f86d081884c7d65") {
		t.Fatalf("expected source hash in detail render")
	}
}

func TestCriticalFindingFailsTrustGate(cur realm, t *testing.T) {
	auditor := testutils.TestAddress("auditor2")
	testing.SetRealm(testing.NewUserRealm(auditor))
	SubmitAudit(
		cross(cur),
		"gno.land/r/demo/risky",
		"sha256:deadbeef00001111",
		1, 1, 0, 0,
		"GNO-01,GNO-04",
		"Persists banker in global state and skips AssertOriginCall on OriginSend.",
	)
	if IsTrusted("gno.land/r/demo/risky", 40) {
		t.Fatalf("realm with critical finding must never pass IsTrusted")
	}
}
