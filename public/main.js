const startShareBtn = document.getElementById('startShare');
const startViewBtn = document.getElementById('startView');
const videoEl = document.getElementById('video');
const fullscreenBtn = document.getElementById('fullscreenBtn'); // Get the button

const socket = new WebSocket(`ws://${window.location.host}`);
let peerConnection;

const configuration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' } // Googleの公開STUNサーバー
    ]
};

// --- Fullscreen Button Logic ---
fullscreenBtn.onclick = () => {
    if (videoEl.requestFullscreen) {
        videoEl.requestFullscreen();
    } else if (videoEl.webkitRequestFullscreen) { /* Safari */
        videoEl.webkitRequestFullscreen();
    } else if (videoEl.msRequestFullscreen) { /* IE11 */
        videoEl.msRequestFullscreen();
    }
};

socket.onmessage = async (event) => {
    const message = JSON.parse(event.data);

    if (message.offer) {
        if (peerConnection) {
            console.log('Existing peer connection, closing it before creating a new one.');
            peerConnection.close();
        }
        peerConnection = new RTCPeerConnection(configuration);
        setupPeerConnection();
        await peerConnection.setRemoteDescription(new RTCSessionDescription(message.offer));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        socket.send(JSON.stringify({ answer: peerConnection.localDescription }));
    } else if (message.answer) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(message.answer));
    } else if (message.candidate) {
        try {
            // Only add candidate if peerConnection is not in a closed state
            if (peerConnection.signalingState !== 'closed') {
                await peerConnection.addIceCandidate(new RTCIceCandidate(message.candidate));
            }
        } catch (e) {
            console.error('Error adding received ice candidate', e);
        }
    }
};

function setupPeerConnection() {
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.send(JSON.stringify({ candidate: event.candidate }));
        }
    };

    peerConnection.ontrack = (event) => {
        if (videoEl.srcObject !== event.streams[0]) {
            videoEl.srcObject = event.streams[0];
            fullscreenBtn.style.display = 'block'; // Show the button
            console.log('Received remote stream');
        }
    };
}

startShareBtn.onclick = async () => {
    if (peerConnection) {
        console.log('Closing existing peer connection');
        peerConnection.close();
    }
    peerConnection = new RTCPeerConnection(configuration);
    setupPeerConnection();

    try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        stream.getTracks().forEach(track => peerConnection.addTrack(track, stream));
        
        // 自分の画面もプレビューとして表示
        videoEl.srcObject = stream; 
        videoEl.muted = true; // 自分の音声がハウリングしないようにミュート
        fullscreenBtn.style.display = 'block'; // Show the button

        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        socket.send(JSON.stringify({ offer: peerConnection.localDescription }));

    } catch (e) {
        console.error('Error starting screen share:', e);
        alert('画面共有を開始できませんでした。');
    }
};

startViewBtn.onclick = () => {
    // Viewer側はOfferを待つだけなので、ボタンクリック時の特別な処理は不要
    // UIフィードバックのために何か表示する
    console.log('Waiting for stream...');
    alert('共有が開始されるのを待っています...');
    startShareBtn.disabled = true; // 閲覧中は共有ボタンを無効化
    startViewBtn.disabled = true;
};

// WebSocketが開いたときの処理
socket.onopen = () => {
    console.log('WebSocket connection established.');
};

// WebSocketエラー時の処理
socket.onerror = (error) => {
    console.error('WebSocket Error:', error);
    alert('サーバーとの接続に失敗しました。');
};
