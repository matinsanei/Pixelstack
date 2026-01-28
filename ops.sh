#!/bin/bash

# IgniteStack Ops Helper
# This script runs the ops-cli from within the container or locally if available.

set -e

if [ "$1" == "build" ]; then
    echo "Building Ops Center..."
    docker-compose build ops-center
    exit 0
fi

# Run the command in the container
docker exec -it ignitestack_ops_center ops-cli "$@"
