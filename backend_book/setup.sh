#!/bin/bash

set -e

echo "=========================================="
echo "🚀 Project Environment Setup Started"
echo "=========================================="

# ----------------------------
# 1. pyenv 존재 확인
# ----------------------------
echo "🔍 Checking pyenv..."

if ! command -v pyenv &> /dev/null; then
    echo "❌ pyenv not found. Please install via brew."
    exit 1
fi

# ----------------------------
# 2. Python 버전 결정
# ----------------------------
# 우선순위:
# 1) .python-version
# 2) pyenv global fallback

if [ -f ".python-version" ]; then
    PYTHON_VERSION=$(cat .python-version)
else
    PYTHON_VERSION=$(pyenv global)
fi

if [ -z "$PYTHON_VERSION" ]; then
    echo "❌ Python version not found (.python-version or pyenv global)"
    exit 1
fi

echo "📌 Target Python version: $PYTHON_VERSION"

# ----------------------------
# 3. pyenv 설치 여부 체크
# ----------------------------
if ! pyenv versions | grep -q "$PYTHON_VERSION"; then
    echo "📦 Python $PYTHON_VERSION not installed. Installing..."
    pyenv install "$PYTHON_VERSION"
fi

# ----------------------------
# 4. pyenv local 설정 (중요)
# ----------------------------
pyenv local "$PYTHON_VERSION"

# shell 반영 (현재 세션)
export PYENV_VERSION="$PYTHON_VERSION"

# ----------------------------
# 5. python 경로 확인
# ----------------------------
PYTHON_BIN=$(pyenv which python)

echo "🐍 Using Python: $PYTHON_BIN"
echo "🐍 Version: $(python --version)"

# ----------------------------
# 6. venv 생성
# ----------------------------
echo "📂 Creating virtual environment..."

if [ -d "venv" ]; then
    echo "⚠️ venv already exists. Skipping creation."
else
    "$PYTHON_BIN" -m venv venv
    echo "✅ venv created"
fi

# ----------------------------
# 7. venv 활성화
# ----------------------------
echo "🔌 Activating venv..."
source venv/bin/activate

# ----------------------------
# 8. pip 업그레이드
# ----------------------------
echo "📦 Upgrading pip..."
pip install --upgrade pip

# ----------------------------
# 9. dependency 설치
# ----------------------------
if [ -f "requirements.txt" ]; then
    echo "📦 Installing requirements..."
    pip install -r requirements.txt
else
    echo "⚠️ requirements.txt not found"
fi

# ----------------------------
# 완료
# ----------------------------
echo "=========================================="
echo "🎉 Setup Complete!"
echo "Python: $(python --version)"
echo "Venv: venv activated"
echo "To activate manually: source venv/bin/activate"
echo "=========================================="