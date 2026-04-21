const PIECE_IMAGES = {
    'p': 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg',
    'n': 'https://upload.wikimedia.org/wikipedia/commons/e/ef/Chess_ndt45.svg',
    'b': 'https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg',
    'r': 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg',
    'q': 'https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg',
    'k': 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg',
    'P': 'https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg',
    'N': 'https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg',
    'B': 'https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg',
    'R': 'https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg',
    'Q': 'https://upload.wikimedia.org/wikipedia/commons/1/15/Chess_qlt45.svg',
    'K': 'https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg'
};

const game = new Chess();
let peer = null;
let connection = null;
let playerColor = 'w'; 

const boardElement = document.getElementById('chessboard');
const movesListElement = document.getElementById('moves-list');
const statusWhiteElements = document.querySelector('.bottom-player .status');
const statusBlackElements = document.querySelector('.top-player .status');

const mpStatusEl = document.getElementById('mp-status');
const myPeerIdEl = document.getElementById('my-peer-id');
const roomIdDisplay = document.getElementById('room-id-display');
const mpActionsEl = document.getElementById('mp-actions');

let selectedSquare = null;
let boardFlipped = false;

function initGame() {
    renderBoard();
    updateStatus();
    
    document.getElementById('reset-btn').addEventListener('click', () => {
        game.reset();
        selectedSquare = null;
        renderBoard();
        renderMoves();
        updateStatus();
        if (connection && connection.open) {
            connection.send({ type: 'reset' });
        }
    });

    document.getElementById('flip-btn').addEventListener('click', () => {
        boardFlipped = !boardFlipped;
        renderBoard();
    });

    document.getElementById('create-room-btn').addEventListener('click', initHost);
    document.getElementById('join-room-btn').addEventListener('click', initJoin);
    
    roomIdDisplay.addEventListener('click', () => {
        navigator.clipboard.writeText(myPeerIdEl.textContent).then(() => {
            const smallText = roomIdDisplay.querySelector('small');
            const orig = smallText.textContent;
            smallText.innerHTML = "<strong style='color: var(--text-color);'>Copied to clipboard!</strong>";
            
            setTimeout(() => {
                smallText.textContent = orig;
            }, 2000);
        });
    });
}

function initHost() {
    mpStatusEl.textContent = 'Status: Creating room...';
    // Generate a simple 6-character room code
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    peer = new Peer(roomCode);
    
    peer.on('open', id => {
        myPeerIdEl.textContent = id;
        roomIdDisplay.style.display = 'block';
        mpActionsEl.style.display = 'none';
        mpStatusEl.textContent = 'Status: Waiting for opponent...';
    });

    peer.on('connection', conn => {
        connection = conn;
        setupConnection('w'); // Host plays as White
        roomIdDisplay.style.display = 'none';
        mpStatusEl.textContent = 'Status: Connected! You are White.';
    });

    peer.on('error', err => {
        if (err.type === 'unavailable-id') {
            // Collision retry
            initHost();
        } else {
            mpStatusEl.textContent = 'Error: ' + err.type;
            mpActionsEl.style.display = 'flex';
        }
    });
}

function initJoin() {
    const roomId = document.getElementById('join-id').value.trim().toUpperCase();
    if (!roomId) return;
    
    mpStatusEl.textContent = 'Status: Joining room...';
    peer = new Peer();
    
    peer.on('open', () => {
        connection = peer.connect(roomId);
        
        connection.on('open', () => {
            setupConnection('b'); // Joiner plays as Black
            mpActionsEl.style.display = 'none';
            mpStatusEl.textContent = 'Status: Connected! You are Black.';
        });
        
        connection.on('error', err => {
            mpStatusEl.textContent = 'Connection Error: ' + err;
        });
    });

    peer.on('error', err => {
        mpStatusEl.textContent = 'Peer Error: ' + err.type;
        mpActionsEl.style.display = 'flex';
    });
}

function setupConnection(color) {
    playerColor = color;
    boardFlipped = (color === 'b');
    renderBoard();

    connection.on('data', data => {
        if (data.type === 'move') {
            game.move(data.move);
            selectedSquare = null;
            renderBoard();
            renderMoves();
            updateStatus();
        } else if (data.type === 'reset') {
            game.reset();
            selectedSquare = null;
            renderBoard();
            renderMoves();
            updateStatus();
        }
    });

    connection.on('close', () => {
        mpStatusEl.textContent = 'Status: Opponent left. Local Mode.';
        playerColor = 'w';
        connection = null;
        mpActionsEl.style.display = 'flex';
    });
}

function renderBoard() {
    boardElement.innerHTML = '';
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

    for (let i = 0; i < 64; i++) {
        const row = Math.floor(i / 8);
        const col = i % 8;
        
        const displayRow = boardFlipped ? 7 - row : row;
        const displayCol = boardFlipped ? 7 - col : col;

        const squareId = files[displayCol] + ranks[displayRow];
        const squareElement = document.createElement('div');
        
        const isDark = (displayRow + displayCol) % 2 === 1;
        squareElement.className = `square ${isDark ? 'dark' : 'light'}`;
        squareElement.dataset.square = squareId;

        if (displayCol === (boardFlipped ? 7 : 0)) {
            const rankLabel = document.createElement('span');
            rankLabel.className = 'square-coord coord-rank';
            rankLabel.textContent = ranks[displayRow];
            squareElement.appendChild(rankLabel);
        }
        if (displayRow === (boardFlipped ? 0 : 7)) {
            const fileLabel = document.createElement('span');
            fileLabel.className = 'square-coord coord-file';
            fileLabel.textContent = files[displayCol];
            squareElement.appendChild(fileLabel);
        }

        const piece = game.get(squareId);
        if (piece) {
            const pieceChar = piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
            const pieceImg = document.createElement('div');
            pieceImg.className = 'piece';
            pieceImg.style.backgroundImage = `url(${PIECE_IMAGES[pieceChar]})`;
            pieceImg.dataset.piece = pieceChar;
            squareElement.appendChild(pieceImg);
        }

        if (squareId === selectedSquare) {
            squareElement.classList.add('selected');
        }

        if (selectedSquare) {
            const moves = game.moves({ square: selectedSquare, verbose: true });
            if (moves.some(m => m.to === squareId)) {
                squareElement.classList.add('valid-move');
            }
        }

        squareElement.addEventListener('click', () => onSquareClick(squareId));
        boardElement.appendChild(squareElement);
    }
}

function onSquareClick(squareId) {
    if (game.game_over()) return;

    // Reject move visually if playing online and it's not the player's turn 
    if (connection && connection.open && game.turn() !== playerColor) {
        document.querySelectorAll('.status').forEach(el => el.classList.add('flash-error'));
        setTimeout(() => {
            document.querySelectorAll('.status').forEach(el => el.classList.remove('flash-error'));
        }, 300);
        return;
    }

    if (selectedSquare) {
        if (selectedSquare === squareId) {
            selectedSquare = null;
            renderBoard();
            return;
        }

        const move = game.move({
            from: selectedSquare,
            to: squareId,
            promotion: 'q' 
        });

        if (move) {
            selectedSquare = null;
            renderBoard();
            renderMoves();
            updateStatus();
            
            // Broadcast valid move to peer
            if (connection && connection.open) {
                connection.send({ type: 'move', move: move });
            }
        } else {
            const piece = game.get(squareId);
            if (piece && piece.color === game.turn()) {
                selectedSquare = squareId;
            } else {
                selectedSquare = null;
            }
            renderBoard();
        }
    } else {
        const piece = game.get(squareId);
        if (piece && piece.color === game.turn()) {
            selectedSquare = squareId;
            renderBoard();
        }
    }
}

function renderMoves() {
    movesListElement.innerHTML = '';
    const history = game.history();
    for (let i = 0; i < history.length; i++) {
        const li = document.createElement('li');
        const moveNumber = Math.floor(i / 2) + 1;
        if (i % 2 === 0) {
            li.textContent = `${moveNumber}. ${history[i]}`;
        } else {
            li.textContent = history[i];
        }
        
        if (i === history.length - 1) {
            li.style.animation = 'fadeIn 0.5s ease';
            li.style.background = 'rgba(255,255,255,0.15)';
        }
        
        movesListElement.appendChild(li);
    }
    movesListElement.scrollTop = movesListElement.scrollHeight;
}

function updateStatus() {
    const isWhiteTurn = game.turn() === 'w';
    let statusText = 'Your turn';
    let endState = false;
    
    if (game.in_checkmate()) {
        statusText = 'Checkmate!';
        endState = true;
    } else if (game.in_draw()) {
        statusText = 'Draw';
        endState = true;
    } else if (game.in_check()) {
        statusText = 'Check!';
    } else if (game.in_stalemate()) {
        statusText = 'Stalemate';
        endState = true;
    }

    if (isWhiteTurn) {
        statusWhiteElements.textContent = statusText;
        statusWhiteElements.classList.add('active');
        statusBlackElements.textContent = endState ? 'Game Over' : 'Waiting...';
        statusBlackElements.classList.remove('active');
        if (endState) statusWhiteElements.classList.remove('active');
    } else {
        statusBlackElements.textContent = statusText;
        statusBlackElements.classList.add('active');
        statusWhiteElements.textContent = endState ? 'Game Over' : 'Waiting...';
        statusWhiteElements.classList.remove('active');
        if (endState) statusBlackElements.classList.remove('active');
    }
}

document.addEventListener('DOMContentLoaded', initGame);
