# Mahjong Zen - Multiplayer Online Mahjong

A real-time multiplayer Mahjong game with chat functionality. No login required.

## Features

- **4 Game Variants**: Riichi (Japanese), Hong Kong Style, American Mahjong, Simplified/Casual
- **2-4 Players**: Host can choose max players
- **Room Codes**: Share 6-character alphanumeric codes to invite friends
- **Real-time Chat**: Chat with players in the lobby and during the game
- **No Login Required**: Just enter a custom name to play

## Tech Stack

- **Frontend**: React with Tailwind CSS
- **Backend**: FastAPI with WebSocket support
- **Database**: MongoDB

## Render Deployment Instructions

### Prerequisites
- A [Render](https://render.com) account
- A [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) account (free tier works)

### Step 1: Set up MongoDB Atlas

1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a database user with password
3. Whitelist all IPs (0.0.0.0/0) for Render access
4. Get your connection string (looks like: `mongodb+srv://user:password@cluster.mongodb.net/`)

### Step 2: Deploy Backend on Render

1. Create a new **Web Service** on Render
2. Connect your GitHub repository
3. Configure the service:
   - **Name**: `mahjong-zen-backend`
   - **Root Directory**: `backend`
   - **Environment**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn server:app --host 0.0.0.0 --port $PORT`

4. Add Environment Variables:
   - `MONGO_URL`: Your MongoDB Atlas connection string
   - `DB_NAME`: `mahjong_zen`
   - `CORS_ORIGINS`: `*` (or your frontend URL for production)

5. Click **Create Web Service**

### Step 3: Deploy Frontend on Render

1. Create a new **Static Site** on Render
2. Connect your GitHub repository
3. Configure the site:
   - **Name**: `mahjong-zen-frontend`
   - **Root Directory**: `frontend`
   - **Build Command**: `yarn install && yarn build`
   - **Publish Directory**: `build`

4. Add Environment Variables:
   - `REACT_APP_BACKEND_URL`: Your backend Render URL (e.g., `https://mahjong-zen-backend.onrender.com`)

5. Click **Create Static Site**

### Step 4: Configure WebSocket Support

Render supports WebSocket connections out of the box. No additional configuration needed.

### Step 5: Update CORS (Optional)

For production, update the `CORS_ORIGINS` environment variable on your backend to only allow your frontend URL:
```
CORS_ORIGINS=https://mahjong-zen-frontend.onrender.com
```

## Local Development

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend
```bash
cd frontend
yarn install
yarn start
```

## API Endpoints

- `POST /api/rooms/create` - Create a new game room
- `POST /api/rooms/join` - Join an existing room
- `GET /api/rooms/{room_code}` - Get room info
- `WS /api/ws/{room_code}/{player_id}` - WebSocket connection for real-time gameplay

## Game Rules

### Simplified/Casual
Basic Mahjong rules focusing on completing a hand of 14 tiles with melds and pairs.

### Riichi (Japanese)
Traditional Japanese rules with riichi declarations and dora tiles.

### Hong Kong Style
Fast-paced variant with flower tiles and scoring multipliers.

### American Mahjong
Uses Charleston passing and special hand patterns.

## License

MIT
