import { useState, useEffect, useRef, useCallback } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Users, MessageCircle, Crown, Send, Copy, Play, ArrowLeft, Loader2 } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;
const WS_URL = BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://');

// ============== TILE SYMBOLS ==============
const TILE_SYMBOLS = {
  bamboo: ['🀐', '🀑', '🀒', '🀓', '🀔', '🀕', '🀖', '🀗', '🀘'],
  circle: ['🀙', '🀚', '🀛', '🀜', '🀝', '🀞', '🀟', '🀠', '🀡'],
  character: ['🀇', '🀈', '🀉', '🀊', '🀋', '🀌', '🀍', '🀎', '🀏'],
  wind: { east: '🀀', south: '🀁', west: '🀂', north: '🀃' },
  dragon: { red: '🀄', green: '🀅', white: '🀆' }
};

const getTileDisplay = (tile) => {
  if (tile.type === 'suit') {
    const symbols = TILE_SYMBOLS[tile.suit];
    return symbols ? symbols[tile.value - 1] : tile.display;
  }
  if (tile.type === 'wind') {
    return TILE_SYMBOLS.wind[tile.value] || tile.display;
  }
  if (tile.type === 'dragon') {
    return TILE_SYMBOLS.dragon[tile.value] || tile.display;
  }
  return tile.display;
};

const getTileClass = (tile) => {
  if (tile.type === 'suit') return tile.suit;
  if (tile.type === 'dragon') return `dragon-${tile.value}`;
  return tile.type;
};

// ============== MAHJONG TILE COMPONENT ==============
const MahjongTile = ({ tile, selected, onClick, showBack, disabled }) => {
  if (showBack) {
    return <div className="mahjong-tile back" data-testid={`tile-back-${tile?.id}`} />;
  }

  return (
    <div
      className={`mahjong-tile ${getTileClass(tile)} ${selected ? 'selected' : ''} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      onClick={disabled ? undefined : onClick}
      data-testid={`tile-${tile.id}`}
    >
      <span className="text-2xl">{getTileDisplay(tile)}</span>
    </div>
  );
};

// ============== LANDING PAGE ==============
const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 noise-overlay">
      <div className="max-w-lg w-full text-center animate-stagger">
        <h1 className="text-5xl md:text-6xl font-semibold mb-4 text-stone-800" style={{ fontFamily: 'Playfair Display, serif' }}>
          Mahjong Online
        </h1>
        <p className="text-lg text-stone-500 mb-12" style={{ fontFamily: 'Manrope, sans-serif' }}>
          Play classic Mahjong with friends online. No login required.
        </p>
        
        <div className="flex flex-col gap-4">
          <Button
            data-testid="create-room-btn"
            onClick={() => navigate('/create')}
            className="btn-primary w-full py-6 text-lg"
            style={{ borderRadius: '9999px' }}
          >
            <Crown className="w-5 h-5" />
            Create Room
          </Button>
          
          <Button
            data-testid="join-room-btn"
            onClick={() => navigate('/join')}
            variant="outline"
            className="btn-secondary w-full py-6 text-lg"
            style={{ borderRadius: '9999px' }}
          >
            <Users className="w-5 h-5" />
            Join Room
          </Button>
        </div>
        
        <p className="mt-12 text-sm text-stone-400">
          4 game variants • 2-4 players • Real-time chat
        </p>
        
        <p className="mt-8 text-xs text-stone-400">
          Created by <span className="font-medium text-stone-500">Mihir Raghavan</span>
        </p>
      </div>
    </div>
  );
};

// ============== CREATE ROOM PAGE ==============
const CreateRoomPage = () => {
  const navigate = useNavigate();
  const [hostName, setHostName] = useState('');
  const [variant, setVariant] = useState('simplified');
  const [maxPlayers, setMaxPlayers] = useState('4');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!hostName.trim()) {
      toast.error('Please enter your name');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/rooms/create`, {
        host_name: hostName.trim(),
        variant,
        max_players: parseInt(maxPlayers)
      });

      const { room_code, player_id } = response.data;
      sessionStorage.setItem('player_id', player_id);
      sessionStorage.setItem('player_name', hostName.trim());
      sessionStorage.setItem('is_host', 'true');
      
      toast.success('Room created!');
      navigate(`/lobby/${room_code}`);
    } catch (error) {
      toast.error('Failed to create room. Please try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 noise-overlay">
      <div className="max-w-md w-full animate-fade-in">
        <button
          data-testid="back-btn"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-stone-500 hover:text-stone-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <h1 className="text-4xl font-semibold mb-2 text-stone-800" style={{ fontFamily: 'Playfair Display, serif' }}>
          Create Room
        </h1>
        <p className="text-stone-500 mb-8">Set up your Mahjong game</p>

        <div className="card space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2 text-stone-600">Your Name</label>
            <Input
              data-testid="host-name-input"
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              placeholder="Enter your name"
              className="input-field"
              maxLength={20}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-stone-600">Game Variant</label>
            <Select value={variant} onValueChange={setVariant}>
              <SelectTrigger data-testid="variant-select" className="input-field">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="riichi">Riichi (Japanese)</SelectItem>
                <SelectItem value="hong_kong">Hong Kong Style</SelectItem>
                <SelectItem value="american">American Mahjong</SelectItem>
                <SelectItem value="simplified">Simplified/Casual</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-stone-600">Max Players</label>
            <Select value={maxPlayers} onValueChange={setMaxPlayers}>
              <SelectTrigger data-testid="players-select" className="input-field">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2">2 Players</SelectItem>
                <SelectItem value="3">3 Players</SelectItem>
                <SelectItem value="4">4 Players</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            data-testid="create-btn"
            onClick={handleCreate}
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Create Room'}
          </Button>
        </div>
      </div>
    </div>
  );
};

// ============== JOIN ROOM PAGE ==============
const JoinRoomPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [roomCode, setRoomCode] = useState(searchParams.get('code') || '');
  const [playerName, setPlayerName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleJoin = async () => {
    if (!roomCode.trim()) {
      toast.error('Please enter a room code');
      return;
    }
    if (!playerName.trim()) {
      toast.error('Please enter your name');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API}/rooms/join`, {
        room_code: roomCode.trim().toUpperCase(),
        player_name: playerName.trim()
      });

      if (response.data.success) {
        sessionStorage.setItem('player_id', response.data.player_id);
        sessionStorage.setItem('player_name', playerName.trim());
        sessionStorage.setItem('is_host', 'false');
        
        toast.success('Joined room!');
        navigate(`/lobby/${roomCode.trim().toUpperCase()}`);
      } else {
        toast.error(response.data.error || 'Failed to join room');
      }
    } catch (error) {
      toast.error('Failed to join room. Please check the code and try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 noise-overlay">
      <div className="max-w-md w-full animate-fade-in">
        <button
          data-testid="back-btn"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-stone-500 hover:text-stone-700 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <h1 className="text-4xl font-semibold mb-2 text-stone-800" style={{ fontFamily: 'Playfair Display, serif' }}>
          Join Room
        </h1>
        <p className="text-stone-500 mb-8">Enter the room code to join a game</p>

        <div className="card space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2 text-stone-600">Room Code</label>
            <Input
              data-testid="room-code-input"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="ABCD12"
              className="input-field text-center text-2xl tracking-widest"
              maxLength={6}
              style={{ fontFamily: 'Source Code Pro, monospace' }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2 text-stone-600">Your Name</label>
            <Input
              data-testid="player-name-input"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Enter your name"
              className="input-field"
              maxLength={20}
            />
          </div>

          <Button
            data-testid="join-btn"
            onClick={handleJoin}
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Join Room'}
          </Button>
        </div>
      </div>
    </div>
  );
};

// ============== LOBBY PAGE ==============
const LobbyPage = () => {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [gameState, setGameState] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const chatEndRef = useRef(null);
  
  const playerId = sessionStorage.getItem('player_id');
  const playerName = sessionStorage.getItem('player_name');
  const isHost = sessionStorage.getItem('is_host') === 'true';

  // Extract room code from URL
  useEffect(() => {
    const path = window.location.pathname;
    const code = path.split('/').pop();
    setRoomCode(code);
  }, []);

  // WebSocket connection
  useEffect(() => {
    if (!roomCode || !playerId) return;

    const ws = new WebSocket(`${WS_URL}/api/ws/${roomCode}/${playerId}`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      console.log('WebSocket connected');
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      switch (data.type) {
        case 'game_state':
          setGameState(data.data);
          if (data.chat_history) {
            setChatMessages(data.chat_history);
          }
          break;
        case 'player_joined':
        case 'player_left':
        case 'player_ready':
          setGameState(data.game_state);
          break;
        case 'chat_message':
          setChatMessages(prev => [...prev, data.data]);
          break;
        case 'game_started':
          setGameState(data.data);
          navigate(`/game/${roomCode}`);
          break;
        case 'error':
          toast.error(data.data.message);
          break;
        default:
          break;
      }
    };

    ws.onclose = () => {
      setConnected(false);
      console.log('WebSocket disconnected');
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      toast.error('Connection error');
    };

    return () => {
      ws.close();
    };
  }, [roomCode, playerId, navigate]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const copyRoomCode = () => {
    navigator.clipboard.writeText(roomCode);
    toast.success('Room code copied!');
  };

  const sendChat = () => {
    if (!chatInput.trim() || !wsRef.current) return;
    
    wsRef.current.send(JSON.stringify({
      action: 'chat',
      message: chatInput.trim()
    }));
    setChatInput('');
  };

  const startGame = () => {
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ action: 'start_game' }));
  };

  const players = gameState?.players ? Object.values(gameState.players) : [];
  const canStart = isHost && players.length >= 2;

  const VARIANT_NAMES = {
    riichi: 'Riichi (Japanese)',
    hong_kong: 'Hong Kong Style',
    american: 'American Mahjong',
    simplified: 'Simplified/Casual'
  };

  return (
    <div className="min-h-screen p-4 md:p-8 noise-overlay">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8 animate-fade-in">
          <div>
            <button
              data-testid="back-to-home-btn"
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-stone-500 hover:text-stone-700 mb-4 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Leave Room
            </button>
            <h1 className="text-3xl md:text-4xl font-semibold text-stone-800" style={{ fontFamily: 'Playfair Display, serif' }}>
              Game Lobby
            </h1>
            <p className="text-stone-500 mt-1">
              {gameState?.variant ? VARIANT_NAMES[gameState.variant] : 'Loading...'} • 
              {gameState?.max_players || 4} Players Max
            </p>
          </div>
          
          <div className="text-center">
            <p className="text-sm text-neutral-600 mb-2">Room Code</p>
            <div className="flex items-center gap-2">
              <span data-testid="room-code-display" className="room-code">{roomCode}</span>
              <Button
                data-testid="copy-code-btn"
                variant="outline"
                size="icon"
                onClick={copyRoomCode}
                className="rounded-full"
              >
                <Copy className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Players Section */}
          <div className="lg:col-span-2">
            <div className="card">
              <div className="flex items-center gap-2 mb-6">
                <Users className="w-5 h-5 text-stone-500" />
                <h2 className="text-xl font-semibold text-stone-800" style={{ fontFamily: 'Playfair Display, serif' }}>
                  Players ({players.length}/{gameState?.max_players || 4})
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {players.map((player, index) => (
                  <div
                    key={player.id}
                    data-testid={`player-card-${player.id}`}
                    className={`player-card ${index === 0 ? 'host' : ''} ${player.id === playerId ? 'ring-2 ring-emerald-500' : ''}`}
                  >
                    <div className="player-avatar">
                      {player.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-800">{player.name}</span>
                        {index === 0 && <Crown className="w-4 h-4 text-amber-500" />}
                        {player.id === playerId && <span className="text-xs text-emerald-600">(You)</span>}
                      </div>
                      <span className="text-sm text-stone-500">
                        {player.seat_wind ? player.seat_wind.charAt(0).toUpperCase() + player.seat_wind.slice(1) + ' Wind' : 'Waiting...'}
                      </span>
                    </div>
                  </div>
                ))}

                {/* Empty slots */}
                {Array.from({ length: (gameState?.max_players || 4) - players.length }).map((_, i) => (
                  <div key={`empty-${i}`} className="player-card opacity-50 border-dashed">
                    <div className="player-avatar bg-stone-300">?</div>
                    <span className="text-stone-500">Waiting for player...</span>
                  </div>
                ))}
              </div>

              {isHost && (
                <Button
                  data-testid="start-game-btn"
                  onClick={startGame}
                  disabled={!canStart}
                  className="btn-primary w-full"
                >
                  <Play className="w-5 h-5" />
                  {canStart ? 'Start Game' : `Need ${2 - players.length} more player(s)`}
                </Button>
              )}

              {!isHost && (
                <div className="text-center text-stone-500 py-4">
                  Waiting for host to start the game...
                </div>
              )}
            </div>
          </div>

          {/* Chat Section */}
          <div className="lg:col-span-1">
            <div className="card h-[400px] lg:h-[500px] flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <MessageCircle className="w-5 h-5 text-stone-500" />
                <h2 className="text-xl font-semibold text-stone-800" style={{ fontFamily: 'Playfair Display, serif' }}>
                  Chat
                </h2>
                <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-red-400'}`} />
              </div>

              <ScrollArea className="flex-1 pr-4">
                <div className="space-y-3">
                  {chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      data-testid={`chat-message-${i}`}
                      className={`chat-message ${msg.player_id === playerId ? 'own' : 'other'}`}
                    >
                      {msg.player_id !== playerId && (
                        <div className="sender">{msg.player_name}</div>
                      )}
                      <div>{msg.message}</div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
              </ScrollArea>

              <div className="chat-input-container mt-4 flex gap-2">
                <Input
                  data-testid="chat-input"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && sendChat()}
                  placeholder="Type a message..."
                  className="flex-1"
                />
                <Button
                  data-testid="send-chat-btn"
                  onClick={sendChat}
                  size="icon"
                  className="rounded-full bg-emerald-700 hover:bg-emerald-600"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============== GAME PAGE ==============
const GamePage = () => {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [gameState, setGameState] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [selectedTile, setSelectedTile] = useState(null);
  const [showChat, setShowChat] = useState(false);
  const wsRef = useRef(null);
  const chatEndRef = useRef(null);
  
  const playerId = sessionStorage.getItem('player_id');
  const playerName = sessionStorage.getItem('player_name');

  // Extract room code from URL
  useEffect(() => {
    const path = window.location.pathname;
    const code = path.split('/').pop();
    setRoomCode(code);
  }, []);

  // WebSocket connection
  useEffect(() => {
    if (!roomCode || !playerId) return;

    const ws = new WebSocket(`${WS_URL}/api/ws/${roomCode}/${playerId}`);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('Game WebSocket connected');
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      switch (data.type) {
        case 'game_state':
          setGameState(data.data);
          if (data.chat_history) {
            setChatMessages(data.chat_history);
          }
          break;
        case 'tile_discarded':
          setGameState(data.data.game_state);
          break;
        case 'chat_message':
          setChatMessages(prev => [...prev, data.data]);
          break;
        case 'game_ended':
          toast.success(`Game ended! Winner: ${data.winner}`);
          break;
        case 'error':
          toast.error(data.data.message);
          break;
        default:
          break;
      }
    };

    ws.onclose = () => {
      console.log('Game WebSocket disconnected');
    };

    return () => {
      ws.close();
    };
  }, [roomCode, playerId]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const sendChat = () => {
    if (!chatInput.trim() || !wsRef.current) return;
    
    wsRef.current.send(JSON.stringify({
      action: 'chat',
      message: chatInput.trim()
    }));
    setChatInput('');
  };

  const discardTile = useCallback((tileId) => {
    if (!wsRef.current || gameState?.current_player !== playerId) return;
    
    wsRef.current.send(JSON.stringify({
      action: 'discard',
      tile_id: tileId
    }));
    setSelectedTile(null);
  }, [gameState, playerId]);

  const myPlayer = gameState?.players?.[playerId];
  const isMyTurn = gameState?.current_player === playerId;
  const players = gameState?.players ? Object.values(gameState.players) : [];
  const otherPlayers = players.filter(p => p.id !== playerId);

  return (
    <div className="min-h-screen bg-emerald-900 noise-overlay">
      {/* Game Table */}
      <div className="game-table min-h-screen flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 text-white">
          <div className="flex items-center gap-4">
            <button
              data-testid="back-to-lobby-btn"
              onClick={() => navigate(`/lobby/${roomCode}`)}
              className="flex items-center gap-2 hover:text-emerald-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Leave
            </button>
            <span className="text-sm opacity-75">Room: {roomCode}</span>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="text-sm">
              Tiles remaining: <strong>{gameState?.wall_remaining || 0}</strong>
            </span>
            <Button
              data-testid="toggle-chat-btn"
              variant="ghost"
              size="icon"
              onClick={() => setShowChat(!showChat)}
              className="text-white hover:bg-emerald-800"
            >
              <MessageCircle className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Main Game Area */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 relative">
          {/* Other Players' Areas */}
          <div className="grid grid-cols-3 gap-4 mb-8 w-full max-w-4xl">
            {otherPlayers.map((player, index) => (
              <div
                key={player.id}
                data-testid={`opponent-area-${player.id}`}
                className={`bg-emerald-800/50 rounded-xl p-4 ${
                  gameState?.current_player === player.id ? 'ring-2 ring-amber-400' : ''
                }`}
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center text-white font-bold text-sm">
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-white font-medium">{player.name}</span>
                  {gameState?.current_player === player.id && (
                    <span className="text-amber-400 text-xs ml-auto">Turn</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {Array.from({ length: player.hand_count || 0 }).map((_, i) => (
                    <div key={i} className="mahjong-tile back w-8 h-10 text-sm" />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Center Discard Area */}
          <div
            data-testid="discard-area"
            className="bg-emerald-950/50 rounded-2xl p-6 mb-8 min-h-[120px] w-full max-w-2xl"
          >
            <p className="text-emerald-300 text-sm mb-3 text-center">Discards</p>
            <div className="flex flex-wrap justify-center gap-2">
              {(gameState?.discards || []).map((discard, i) => (
                <MahjongTile
                  key={i}
                  tile={discard.tile}
                  disabled
                />
              ))}
              {(!gameState?.discards || gameState.discards.length === 0) && (
                <p className="text-emerald-500 text-sm">No discards yet</p>
              )}
            </div>
          </div>

          {/* My Hand */}
          <div
            data-testid="my-hand"
            className={`bg-emerald-800/70 rounded-2xl p-6 w-full max-w-4xl ${
              isMyTurn ? 'ring-2 ring-amber-400' : ''
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-white font-semibold">{playerName}</span>
                {myPlayer?.seat_wind && (
                  <span className="text-emerald-300 text-sm">
                    ({myPlayer.seat_wind.charAt(0).toUpperCase() + myPlayer.seat_wind.slice(1)} Wind)
                  </span>
                )}
              </div>
              {isMyTurn && (
                <span className="bg-amber-500 text-amber-950 px-3 py-1 rounded-full text-sm font-semibold">
                  Your Turn
                </span>
              )}
            </div>
            
            <div className="flex flex-wrap justify-center gap-2">
              {(myPlayer?.hand || []).map((tile) => (
                <MahjongTile
                  key={tile.id}
                  tile={tile}
                  selected={selectedTile === tile.id}
                  onClick={() => {
                    if (isMyTurn) {
                      if (selectedTile === tile.id) {
                        discardTile(tile.id);
                      } else {
                        setSelectedTile(tile.id);
                      }
                    }
                  }}
                  disabled={!isMyTurn}
                />
              ))}
            </div>
            
            {isMyTurn && (
              <p className="text-emerald-300 text-sm text-center mt-4">
                Click a tile to select, click again to discard
              </p>
            )}
          </div>
        </div>

        {/* Chat Overlay */}
        {showChat && (
          <div
            data-testid="game-chat-panel"
            className="fixed right-4 bottom-4 w-80 h-96 bg-white rounded-xl shadow-2xl flex flex-col overflow-hidden animate-fade-in"
          >
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-semibold text-neutral-900">Chat</h3>
              <button onClick={() => setShowChat(false)} className="text-neutral-500 hover:text-neutral-900">
                ✕
              </button>
            </div>
            
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-3">
                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={`chat-message ${msg.player_id === playerId ? 'own' : 'other'}`}
                  >
                    {msg.player_id !== playerId && (
                      <div className="sender">{msg.player_name}</div>
                    )}
                    <div>{msg.message}</div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>

            <div className="p-4 border-t flex gap-2">
              <Input
                data-testid="game-chat-input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendChat()}
                placeholder="Type a message..."
                className="flex-1"
              />
              <Button onClick={sendChat} size="icon" className="rounded-full">
                <Send className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
      
      <Toaster position="top-center" richColors />
    </div>
  );
};

// ============== MAIN APP ==============
function App() {
  return (
    <div className="App">
      <Toaster position="top-center" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/create" element={<CreateRoomPage />} />
          <Route path="/join" element={<JoinRoomPage />} />
          <Route path="/lobby/:roomCode" element={<LobbyPage />} />
          <Route path="/game/:roomCode" element={<GamePage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
