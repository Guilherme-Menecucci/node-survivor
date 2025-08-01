#!/bin/bash

# VampScript Docker Server Startup Script

set -e

echo "🐳 VampScript Docker Server Setup"
echo "=================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is installed and running
check_docker() {
    print_status "Checking Docker installation..."

    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi

    if ! docker info &> /dev/null; then
        print_error "Docker daemon is not running. Please start Docker."
        exit 1
    fi

    print_success "Docker is installed and running"
}

# Check if Docker Compose is available
check_docker_compose() {
    print_status "Checking Docker Compose..."

    if ! command -v docker-compose &> /dev/null; then
        if ! docker compose version &> /dev/null; then
            print_error "Docker Compose is not available. Please install Docker Compose."
            exit 1
        else
            # Use 'docker compose' instead of 'docker-compose'
            DOCKER_COMPOSE="docker compose"
        fi
    else
        DOCKER_COMPOSE="docker-compose"
    fi

    print_success "Docker Compose is available"
}

# Install Node.js dependencies
install_dependencies() {
    print_status "Installing Node.js dependencies..."

    if [ ! -f "package.json" ]; then
        print_error "package.json not found. Make sure you're in the server directory."
        exit 1
    fi

    npm install
    print_success "Dependencies installed"
}

# Build Docker images
build_images() {
    print_status "Building Docker images..."

    # Build main orchestrator image
    print_status "Building orchestrator image..."
    docker build -t vampscript-server:latest .

    # Build game room image
    print_status "Building game room image..."
    docker build -f Dockerfile.gameroom -t vampscript-gameroom:latest .

    print_success "Docker images built successfully"
}

# Start the services
start_services() {
    print_status "Starting VampScript services..."

    # Create network if it doesn't exist
    docker network create vampscript-network 2>/dev/null || true

    # Start services with Docker Compose
    $DOCKER_COMPOSE up -d

    print_success "Services started successfully"
}

# Show service status
show_status() {
    print_status "Service Status:"
    echo ""
    $DOCKER_COMPOSE ps
    echo ""

    print_status "Checking service health..."

    # Wait a moment for services to start
    sleep 5

    # Check if orchestrator is responding
    if curl -s --connect-timeout 5 http://localhost:8080 >/dev/null 2>&1; then
        print_success "Orchestrator service is responding on port 8080"
    else
        print_warning "Orchestrator service may still be starting..."
    fi

    # Check Redis
    if docker exec vampscript-server-redis-1 redis-cli ping >/dev/null 2>&1; then
        print_success "Redis is running and responding"
    else
        print_warning "Redis may still be starting..."
    fi
}

# Show logs
show_logs() {
    print_status "Recent logs (use Ctrl+C to exit):"
    echo ""
    $DOCKER_COMPOSE logs -f --tail=50
}

# Clean up function
cleanup() {
    print_status "Cleaning up Docker resources..."

    # Stop services
    $DOCKER_COMPOSE down -v

    # Remove unused containers and images
    docker system prune -f

    print_success "Cleanup completed"
}

# Main script logic
main() {
    case "${1:-start}" in
        "start")
            check_docker
            check_docker_compose
            install_dependencies
            build_images
            start_services
            show_status
            echo ""
            print_success "VampScript Docker Server is now running!"
            echo ""
            echo "📋 Quick Commands:"
            echo "  View logs:    $0 logs"
            echo "  Check status: $0 status"
            echo "  Stop server:  $0 stop"
            echo "  Restart:      $0 restart"
            echo "  Clean up:     $0 clean"
            echo ""
            echo "🌐 Server URL: ws://localhost:8080"
            ;;
        "stop")
            print_status "Stopping VampScript services..."
            $DOCKER_COMPOSE down
            print_success "Services stopped"
            ;;
        "restart")
            print_status "Restarting VampScript services..."
            $DOCKER_COMPOSE restart
            show_status
            print_success "Services restarted"
            ;;
        "status")
            show_status
            ;;
        "logs")
            show_logs
            ;;
        "build")
            build_images
            ;;
        "clean")
            cleanup
            ;;
        "help"|"-h"|"--help")
            echo "VampScript Docker Server Management Script"
            echo ""
            echo "Usage: $0 [command]"
            echo ""
            echo "Commands:"
            echo "  start     - Start the VampScript server (default)"
            echo "  stop      - Stop all services"
            echo "  restart   - Restart all services"
            echo "  status    - Show service status"
            echo "  logs      - Show service logs"
            echo "  build     - Build Docker images only"
            echo "  clean     - Stop services and clean up resources"
            echo "  help      - Show this help message"
            echo ""
            ;;
        *)
            print_error "Unknown command: $1"
            echo "Use '$0 help' for available commands"
            exit 1
            ;;
    esac
}

# Run main function with all arguments
main "$@"
