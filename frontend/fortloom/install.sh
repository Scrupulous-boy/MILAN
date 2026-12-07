#!/bin/sh
# Fortloom installer for Linux, macOS and WSL. https://milanlife.in/developers
set -e
command -v python3 >/dev/null 2>&1 || { echo "Fortloom needs python3. Please install python3 first."; exit 1; }
BIN="$HOME/.local/bin"
mkdir -p "$BIN"
curl -fsSL https://milanlife.in/fortloom/fortloom.py -o "$BIN/fortloom"
chmod +x "$BIN/fortloom"
echo "Fortloom installed."
case ":$PATH:" in
  *":$BIN:"*) echo "Type: fortloom" ;;
  *) echo "Add this line to ~/.bashrc or ~/.zshrc, then open a new terminal:"; echo '  export PATH="$HOME/.local/bin:$PATH"'; echo "Then type: fortloom" ;;
esac
