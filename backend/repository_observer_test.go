package main

import (
	"testing"

	"trustbridge/internal/ai"
)

func TestObserverFailureStatus(t *testing.T) {
	for _, tc := range []struct {
		err  error
		want int
	}{
		{ai.ObserverProviderError{Code: 429}, 429},
		{ai.ObserverProviderError{Code: 503}, 503},
		{ai.ObserverProviderError{Code: 500}, 503},
		{ai.ObserverProviderError{Code: 404}, 502},
		{ai.ErrTool, 502},
		{ai.ErrTemporary, 502},
	} {
		if got, _ := observerFailure(tc.err); got != tc.want {
			t.Fatalf("err=%v status=%d want=%d", tc.err, got, tc.want)
		}
	}
}
