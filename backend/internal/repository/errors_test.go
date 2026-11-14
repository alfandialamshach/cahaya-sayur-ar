package repository

import "testing"

func TestLikePatternEscapesWildcards(t *testing.T) {
	cases := map[string]string{
		"bayam": "%bayam%",
		"%":     `%\%%`,
		"a_b":   `%a\_b%`,
		`c\d`:   `%c\\d%`,
	}
	for in, want := range cases {
		if got := likePattern(in); got != want {
			t.Errorf("likePattern(%q) = %q, want %q", in, got, want)
		}
	}
}
