const viewerConnections = new Map();

const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

async function setupViewerConnection(viewerId) {
  const pc = new RTCPeerConnection(rtcConfig);
  viewerConnections.set(viewerId, pc);

  if (localStream) {
    localStream.getTracks().forEach(track => {
      pc.addTrack(track, localStream);
    });
  }

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('ice-candidate', {
        candidate: event.candidate,
        target: viewerId
      });
    }
  };

  pc.onconnectionstatechange = () => {
    console.log(`Viewer ${viewerId} connection state: ${pc.connectionState}`);
    if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
      viewerConnections.delete(viewerId);
      pc.close();
    }
  };

  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('offer', {
      sdp: offer,
      target: viewerId
    });
  } catch (err) {
    console.error('Error creating offer:', err);
  }
}
