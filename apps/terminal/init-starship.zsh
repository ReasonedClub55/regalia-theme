# Sourced at the end of .zshrc by linux/setup/terminal.sh --starship.
[[ -o interactive && -t 1 && ${REGALIA_NO_PROMPT:-0} != 1 ]] || return 0
if ! command -v starship >/dev/null; then
  [[ -x $HOME/.local/bin/starship ]] || return 0
  export PATH="$HOME/.local/bin:$PATH"
fi

# %x is this sourced file; :A:h resolves its parent even through a symlink.
if [[ ${REGALIA_PLAIN:-0} == 1 ]]; then
  export STARSHIP_CONFIG="${${(%):-%x}:A:h}/starship-plain.toml"
else
  export STARSHIP_CONFIG="${${(%):-%x}:A:h}/starship.toml"
fi
eval "$(starship init zsh)"
