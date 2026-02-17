#!/bin/bash

echo "Checking todo table..."

mysql -u root -padmin <<EOF
USE todo_api;
SELECT * FROM todos;
EOF
