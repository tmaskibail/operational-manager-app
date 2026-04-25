# Create and activate a Python virtual environment
python -m venv venv
source venv/bin/activate  # On Windows use: venv\Scripts\activate

# Install dependencies
pip install -r backend/requirements.txt

# Export your Databricks credentials
export DATABRICKS_SERVER_HOSTNAME="your-workspace.cloud.databricks.com"
export DATABRICKS_HTTP_PATH="/sql/1.0/endpoints/your-endpoint-id"
export DATABRICKS_TOKEN="your-personal-access-token"

# Start the FastAPI server with hot-reloading
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000

# Open a new terminal window, navigate to the frontend folder, and start Vite.
cd frontend
npm run dev
