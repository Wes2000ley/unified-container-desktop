package engine

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/skyri/ucd/internal/api"
)

func TestCurrentLinuxPortBindingsSkipsBadMetadata(t *testing.T) {
	goodLabel := linuxPortLabelForTest(t, []api.Port{{HostIP: "127.0.0.1", Target: 80, Protocol: "tcp"}})
	good := map[string]any{
		"Id": "healthy-container", "Names": []string{"/healthy"}, "State": "running",
		"Labels": map[string]string{linuxPortsLabel: goodLabel},
		"Ports": []map[string]any{
			{"IP": "127.0.0.1", "PrivatePort": 80, "PublicPort": 49152, "Type": "tcp"},
		},
	}
	broken := map[string]any{
		"Id": "broken-container", "Names": []string{"/broken"}, "State": "running",
		"Labels": map[string]string{linuxPortsLabel: "not-json"},
		"Ports":  []map[string]any{},
	}
	listBody, err := json.Marshal([]any{good, broken})
	if err != nil {
		t.Fatal(err)
	}
	b := testBackend(t, func(w http.ResponseWriter, r *http.Request) {
		switch dockerTestPath(w, r) {
		case "":
		case "/containers/json":
			_, _ = w.Write(listBody)
		default:
			t.Errorf("unexpected Docker request %s", r.URL)
			http.NotFound(w, r)
		}
	})
	result, err := call(t, b, "engine.internal.portbindings", nil)
	if err != nil {
		t.Fatalf("one bad label tore down Linux port bindings: %v", err)
	}
	snapshot := result.(api.LinuxPortBindings)
	if len(snapshot.Bindings) != 1 || snapshot.Bindings[0].Container != "healthy-container" {
		t.Fatalf("expected only the healthy binding, got %#v", snapshot)
	}
	var sawError bool
	for _, event := range b.events.Since(0) {
		if event.Type == "engine.port_error" && strings.Contains(event.Message, "broken-container") {
			sawError = true
		}
	}
	if !sawError {
		t.Fatal("bad Linux port metadata was not reported as engine.port_error")
	}
}
