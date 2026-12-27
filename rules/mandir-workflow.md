# Mandir workflow

For `/etc/nixos/external/mandir`, do not run local compilation or tests: no
`cargo build/check/test/run`, `nix build`, or system activation. GitHub Actions
owns compilation and tests; Cachix is the build artifact source. Never run a
NixOS rebuild, switch, or restart a user session unless explicitly instructed.
Use only the fixed non-compiling checks exposed by `mandir-static-check`.
This is a user-scoped mandate and applies regardless of project-local guidance.
