from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Optional, Any
import uuid
import random
import string
from datetime import datetime, timezone
import json
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== MAHJONG TILE DEFINITIONS ==============

# Standard Mahjong tiles
SUITS = ['bamboo', 'circle', 'character']
HONORS = ['east', 'south', 'west', 'north']  # Winds
DRAGONS = ['red', 'green', 'white']
FLOWERS = ['plum', 'orchid', 'chrysanthemum', 'bamboo_flower', 'spring', 'summer', 'autumn', 'winter']

def generate_tile_set(variant: str) -> List[Dict]:
    """Generate a complete set of Mahjong tiles based on variant"""
    tiles = []
    tile_id = 0
    
    # Suited tiles (1-9 in each suit, 4 copies each)
    for suit in SUITS:
        for num in range(1, 10):
            for _ in range(4):
                tiles.append({
                    'id': tile_id,
                    'type': 'suit',
                    'suit': suit,
                    'value': num,
                    'display': f"{num}{suit[0].upper()}"
                })
                tile_id += 1
    
    # Honor tiles (winds, 4 copies each)
    for honor in HONORS:
        for _ in range(4):
            tiles.append({
                'id': tile_id,
                'type': 'wind',
                'value': honor,
                'display': honor[0].upper()
            })
            tile_id += 1
    
    # Dragon tiles (4 copies each)
    for dragon in DRAGONS:
        for _ in range(4):
            tiles.append({
                'id': tile_id,
                'type': 'dragon',
                'value': dragon,
                'display': dragon[0].upper() + 'D'
            })
            tile_id += 1
    
    # Flower tiles (only for certain variants)
    if variant in ['hong_kong', 'american']:
        for flower in FLOWERS:
            tiles.append({
                'id': tile_id,
                'type': 'flower',
                'value': flower,
                'display': 'F'
            })
            tile_id += 1
    
    return tiles


# ============== GAME STATE MANAGEMENT ==============

class GameState:
    def __init__(self, room_id: str, variant: str, max_players: int):
        self.room_id = room_id
        self.variant = variant
        self.max_players = max_players
        self.players = {}  # player_id -> player_data
        self.turn_order = []
        self.current_turn = 0
        self.wall = []
        self.discards = []
        self.game_started = False
        self.game_ended = False
        self.winner = None
        self.round_wind = 'east'
        self.dealer_index = 0
        
    def add_player(self, player_id: str, name: str):
        if len(self.players) >= self.max_players:
            return False
        self.players[player_id] = {
            'id': player_id,
            'name': name,
            'hand': [],
            'melds': [],
            'discards': [],
            'score': 0,
            'seat_wind': HONORS[len(self.players)] if len(self.players) < 4 else None,
            'is_ready': False
        }
        self.turn_order.append(player_id)
        return True
    
    def remove_player(self, player_id: str):
        if player_id in self.players:
            del self.players[player_id]
            self.turn_order.remove(player_id)
            return True
        return False
    
    def start_game(self):
        if len(self.players) < 2:
            return False
        
        # Generate and shuffle tiles
        self.wall = generate_tile_set(self.variant)
        random.shuffle(self.wall)
        
        # Deal tiles (13 to each player, 14 to dealer)
        tiles_per_player = 13
        for i, player_id in enumerate(self.turn_order):
            hand_size = tiles_per_player + 1 if i == 0 else tiles_per_player
            self.players[player_id]['hand'] = self.wall[:hand_size]
            self.wall = self.wall[hand_size:]
        
        self.game_started = True
        self.current_turn = 0
        return True
    
    def draw_tile(self, player_id: str) -> Optional[Dict]:
        if not self.wall:
            self.game_ended = True
            return None
        
        tile = self.wall.pop(0)
        self.players[player_id]['hand'].append(tile)
        return tile
    
    def discard_tile(self, player_id: str, tile_id: int) -> Optional[Dict]:
        player = self.players.get(player_id)
        if not player:
            return None
        
        # Find and remove tile from hand
        tile_index = None
        for i, tile in enumerate(player['hand']):
            if tile['id'] == tile_id:
                tile_index = i
                break
        
        if tile_index is None:
            return None
        
        tile = player['hand'].pop(tile_index)
        self.discards.append({'tile': tile, 'player_id': player_id})
        player['discards'].append(tile)
        
        # Move to next turn
        self.current_turn = (self.current_turn + 1) % len(self.turn_order)
        return tile
    
    def get_current_player(self) -> str:
        if not self.turn_order:
            return None
        return self.turn_order[self.current_turn]
    
    def to_dict(self, for_player_id: str = None) -> Dict:
        """Convert game state to dict, optionally hiding other players' hands"""
        players_data = {}
        for pid, pdata in self.players.items():
            player_info = {
                'id': pdata['id'],
                'name': pdata['name'],
                'melds': pdata['melds'],
                'discards': pdata['discards'],
                'score': pdata['score'],
                'seat_wind': pdata['seat_wind'],
                'hand_count': len(pdata['hand']),
                'is_ready': pdata['is_ready']
            }
            # Only show hand to the owner
            if for_player_id == pid:
                player_info['hand'] = pdata['hand']
            players_data[pid] = player_info
        
        return {
            'room_id': self.room_id,
            'variant': self.variant,
            'max_players': self.max_players,
            'players': players_data,
            'turn_order': self.turn_order,
            'current_turn': self.current_turn,
            'current_player': self.get_current_player(),
            'wall_remaining': len(self.wall),
            'discards': self.discards[-10:] if self.discards else [],  # Last 10 discards
            'game_started': self.game_started,
            'game_ended': self.game_ended,
            'winner': self.winner,
            'round_wind': self.round_wind
        }


# ============== WEBSOCKET CONNECTION MANAGER ==============

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, Dict[str, WebSocket]] = {}  # room_id -> {player_id -> websocket}
        self.games: Dict[str, GameState] = {}  # room_id -> GameState
        self.player_rooms: Dict[str, str] = {}  # player_id -> room_id
        self.chat_history: Dict[str, List[Dict]] = {}  # room_id -> messages

    async def connect(self, websocket: WebSocket, room_id: str, player_id: str):
        await websocket.accept()
        if room_id not in self.active_connections:
            self.active_connections[room_id] = {}
        self.active_connections[room_id][player_id] = websocket
        self.player_rooms[player_id] = room_id

    def disconnect(self, room_id: str, player_id: str):
        if room_id in self.active_connections:
            if player_id in self.active_connections[room_id]:
                del self.active_connections[room_id][player_id]
        if player_id in self.player_rooms:
            del self.player_rooms[player_id]

    async def broadcast_to_room(self, room_id: str, message: dict, exclude_player: str = None):
        if room_id in self.active_connections:
            for player_id, connection in self.active_connections[room_id].items():
                if player_id != exclude_player:
                    try:
                        await connection.send_json(message)
                    except Exception as e:
                        logger.error(f"Error sending to {player_id}: {e}")

    async def send_to_player(self, room_id: str, player_id: str, message: dict):
        if room_id in self.active_connections and player_id in self.active_connections[room_id]:
            try:
                await self.active_connections[room_id][player_id].send_json(message)
            except Exception as e:
                logger.error(f"Error sending to {player_id}: {e}")

    def create_room(self, room_id: str, variant: str, max_players: int):
        self.games[room_id] = GameState(room_id, variant, max_players)
        self.chat_history[room_id] = []
        return self.games[room_id]

    def get_game(self, room_id: str) -> Optional[GameState]:
        return self.games.get(room_id)

    def add_chat_message(self, room_id: str, player_id: str, player_name: str, message: str):
        if room_id not in self.chat_history:
            self.chat_history[room_id] = []
        msg = {
            'player_id': player_id,
            'player_name': player_name,
            'message': message,
            'timestamp': datetime.now(timezone.utc).isoformat()
        }
        self.chat_history[room_id].append(msg)
        # Keep only last 100 messages
        self.chat_history[room_id] = self.chat_history[room_id][-100:]
        return msg


manager = ConnectionManager()


# ============== HELPER FUNCTIONS ==============

def generate_room_code() -> str:
    """Generate a unique 6-character alphanumeric room code"""
    return ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))


# ============== PYDANTIC MODELS ==============

class CreateRoomRequest(BaseModel):
    host_name: str
    variant: str = 'simplified'
    max_players: int = 4

class CreateRoomResponse(BaseModel):
    room_code: str
    player_id: str

class JoinRoomRequest(BaseModel):
    room_code: str
    player_name: str

class JoinRoomResponse(BaseModel):
    success: bool
    player_id: Optional[str] = None
    error: Optional[str] = None

class RoomInfoResponse(BaseModel):
    exists: bool
    variant: Optional[str] = None
    max_players: Optional[int] = None
    current_players: Optional[int] = None
    game_started: Optional[bool] = None


# ============== REST API ENDPOINTS ==============

@api_router.get("/")
async def root():
    return {"message": "Mahjong Online API"}

@api_router.post("/rooms/create", response_model=CreateRoomResponse)
async def create_room(request: CreateRoomRequest):
    room_code = generate_room_code()
    
    # Ensure unique room code
    while manager.get_game(room_code):
        room_code = generate_room_code()
    
    player_id = str(uuid.uuid4())
    game = manager.create_room(room_code, request.variant, request.max_players)
    game.add_player(player_id, request.host_name)
    
    # Store room in MongoDB for persistence
    await db.rooms.insert_one({
        'room_code': room_code,
        'variant': request.variant,
        'max_players': request.max_players,
        'host_id': player_id,
        'created_at': datetime.now(timezone.utc).isoformat(),
        'status': 'waiting'
    })
    
    return CreateRoomResponse(room_code=room_code, player_id=player_id)

@api_router.post("/rooms/join", response_model=JoinRoomResponse)
async def join_room(request: JoinRoomRequest):
    game = manager.get_game(request.room_code)
    
    if not game:
        return JoinRoomResponse(success=False, error="Room not found")
    
    if game.game_started:
        return JoinRoomResponse(success=False, error="Game already in progress")
    
    if len(game.players) >= game.max_players:
        return JoinRoomResponse(success=False, error="Room is full")
    
    player_id = str(uuid.uuid4())
    if not game.add_player(player_id, request.player_name):
        return JoinRoomResponse(success=False, error="Could not join room")
    
    return JoinRoomResponse(success=True, player_id=player_id)

@api_router.get("/rooms/{room_code}", response_model=RoomInfoResponse)
async def get_room_info(room_code: str):
    game = manager.get_game(room_code)
    
    if not game:
        return RoomInfoResponse(exists=False)
    
    return RoomInfoResponse(
        exists=True,
        variant=game.variant,
        max_players=game.max_players,
        current_players=len(game.players),
        game_started=game.game_started
    )


# ============== WEBSOCKET ENDPOINT ==============

@api_router.websocket("/ws/{room_code}/{player_id}")
async def websocket_endpoint(websocket: WebSocket, room_code: str, player_id: str):
    game = manager.get_game(room_code)
    
    if not game or player_id not in game.players:
        await websocket.close(code=4000, reason="Invalid room or player")
        return
    
    await manager.connect(websocket, room_code, player_id)
    player_name = game.players[player_id]['name']
    
    try:
        # Send initial game state to the connecting player
        await manager.send_to_player(room_code, player_id, {
            'type': 'game_state',
            'data': game.to_dict(player_id),
            'chat_history': manager.chat_history.get(room_code, [])
        })
        
        # Notify others of new connection
        await manager.broadcast_to_room(room_code, {
            'type': 'player_joined',
            'data': {'player_id': player_id, 'player_name': player_name},
            'game_state': game.to_dict()
        }, exclude_player=player_id)
        
        while True:
            data = await websocket.receive_json()
            action = data.get('action')
            
            if action == 'chat':
                message = data.get('message', '')
                chat_msg = manager.add_chat_message(room_code, player_id, player_name, message)
                await manager.broadcast_to_room(room_code, {
                    'type': 'chat_message',
                    'data': chat_msg
                })
            
            elif action == 'start_game':
                if game.turn_order[0] == player_id:  # Only host can start
                    if game.start_game():
                        # Send personalized game state to each player
                        for pid in game.turn_order:
                            await manager.send_to_player(room_code, pid, {
                                'type': 'game_started',
                                'data': game.to_dict(pid)
                            })
                    else:
                        await manager.send_to_player(room_code, player_id, {
                            'type': 'error',
                            'data': {'message': 'Cannot start game. Need at least 2 players.'}
                        })
            
            elif action == 'discard':
                tile_id = data.get('tile_id')
                if game.get_current_player() == player_id:
                    discarded_tile = game.discard_tile(player_id, tile_id)
                    if discarded_tile:
                        # Draw tile for next player
                        next_player = game.get_current_player()
                        drawn_tile = game.draw_tile(next_player)
                        
                        # Send updated state to all players
                        for pid in game.turn_order:
                            await manager.send_to_player(room_code, pid, {
                                'type': 'tile_discarded',
                                'data': {
                                    'discarded_by': player_id,
                                    'tile': discarded_tile,
                                    'game_state': game.to_dict(pid)
                                }
                            })
            
            elif action == 'ready':
                game.players[player_id]['is_ready'] = True
                await manager.broadcast_to_room(room_code, {
                    'type': 'player_ready',
                    'data': {'player_id': player_id},
                    'game_state': game.to_dict()
                })
                
    except WebSocketDisconnect:
        manager.disconnect(room_code, player_id)
        if game:
            game.remove_player(player_id)
            await manager.broadcast_to_room(room_code, {
                'type': 'player_left',
                'data': {'player_id': player_id, 'player_name': player_name},
                'game_state': game.to_dict()
            })
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        manager.disconnect(room_code, player_id)


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
