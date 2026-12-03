package safe_vault

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/verirealm"
)

func TestComposableCrossRealmTrustGate(cur realm, t *testing.T) {
	auditor := testutils.TestAddress("auditor")
	operator := testutils.TestAddress("operator")

	// Anchor 1 safe realm (100/100 A+) and 1 risky realm (82/100 B with HIGH finding)
	testing.SetRealm(testing.NewUserRealm(auditor))
	verirealm.SubmitAudit(
		cross(cur),
		"gno.land/r/sys/users",
		"sha256:aaa1112223334445",
		0, 0, 0, 0,
		"NONE",
		"Zero findings across GNO-01..GNO-15.",
	)
	verirealm.SubmitAudit(
		cross(cur),
		"gno.land/r/gnoland/blog",
		"sha256:bbb1112223334445",
		0, 1, 0, 0,
		"GNO-03",
		"High GNO-03 unguarded unsafe.OriginCaller() in admin.gno:66.",
	)

	// SafeVault approves r/sys/users (100 >= 85) and blocks r/gnoland/blog (82 < 85)
	testing.SetRealm(testing.NewUserRealm(operator))
	if !ApproveIntegration(cross(cur), "gno.land/r/sys/users") {
		t.Fatalf("expected r/sys/users to be approved")
	}
	if !IsApproved("gno.land/r/sys/users") {
		t.Fatalf("expected IsApproved(r/sys/users) == true")
	}
	if ApproveIntegration(cross(cur), "gno.land/r/gnoland/blog") {
		t.Fatalf("expected r/gnoland/blog (82/100) to be blocked by SafeVault threshold 85")
	}
	if IsApproved("gno.land/r/gnoland/blog") {
		t.Fatalf("blocked realm must never appear approved")
	}

	okCnt, blkCnt, reqScore := Stats()
	if okCnt != 1 || blkCnt != 1 || reqScore != 85 {
		t.Fatalf("unexpected stats: %d %d %d", okCnt, blkCnt, reqScore)
	}
	md := Render("")
	if !strings.Contains(md, "ALLOWED") || !strings.Contains(md, "r/gnoland/blog") {
		t.Fatalf("unexpected Render output: %s", md)
	}
}
