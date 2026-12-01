#!/bin/bash
set -e

echo "🚀 Starting TaskFlow in dev mode..."
echo ""

# Check Docker
if ! command -v docker &> /dev/null; then
  echo "❌ Docker not found. Please install Docker Desktop."
  exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null 2>&1; then
  echo "❌ Docker Compose not found."
  exit 1
fi

# Use 'docker compose' or 'docker-compose'
DC="docker compose"
$DC version &> /dev/null 2>&1 || DC="docker-compose"

echo "📦 Building images..."
$DC build

echo ""
echo "🏃 Starting services..."
$DC up -d

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 5

echo ""
echo "✅ TaskFlow is running!"
echo ""
echo "  🌐 Frontend:        http://localhost:3000"
echo "  🔀 API Gateway:     http://localhost:4000"
echo "  👤 User Service:    http://localhost:4001"
echo "  📁 Project Service: http://localhost:4002"
echo "  ✅ Task Service:    http://localhost:4003"
echo "  🏥 Health Check:    http://localhost:4000/api/health/all"
echo ""
echo "📋 Logs: docker compose logs -f"
echo "🛑 Stop: docker compose down"
