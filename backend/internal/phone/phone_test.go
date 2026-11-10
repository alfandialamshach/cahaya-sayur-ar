package phone

import "testing"

func TestNormalize(t *testing.T) {
	cases := map[string]string{
		"0813-2999-0699":    "6281329990699",
		"+62 813 2999 0699": "6281329990699",
		"81329990699":       "6281329990699",
		"":                  "",
	}
	for in, want := range cases {
		if got := Normalize(in); got != want {
			t.Errorf("Normalize(%q) = %q, want %q", in, got, want)
		}
	}
}
