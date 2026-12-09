// One WebSocket connection for the whole app. Pages subscribe to the messages they care about:
//   activity        - anonymized activity from other users (Live Activity feed)
//   online          - how many users are connected
//   notify          - a message meant for you (visit confirmed, new appointment request, ...)
//   visits-changed  - reload your visit list
//   clinic-changed  - (vets) reload the patient list
//   patient-log     - (vets) a patient's owner logged a home entry
//   status          - sent locally when the connection opens or closes

class LiveSocket {
  constructor() {
    this.listeners = new Set();
    this.socket = null;
    this.connected = false;
    this.online = 0;
    this.wanted = false;
    this.retryTimer = null;
  }

  connect() {
    this.wanted = true;
    if (this.socket) return;
    const protocol = window.location.protocol === 'http:' ? 'ws' : 'wss';
    const socket = new WebSocket(`${protocol}://${window.location.host}/ws`);
    this.socket = socket;

    socket.onopen = () => this.setConnected(true);
    socket.onmessage = (event) => {
      try {
        this.emit(JSON.parse(event.data));
      } catch {
        // ignore anything that isn't JSON
      }
    };
    socket.onclose = () => {
      this.socket = null;
      this.setConnected(false);
      // Try again in a few seconds unless we logged out
      if (this.wanted) this.retryTimer = setTimeout(() => this.connect(), 3000);
    };
  }

  disconnect() {
    this.wanted = false;
    clearTimeout(this.retryTimer);
    if (this.socket) this.socket.close();
  }

  setConnected(connected) {
    this.connected = connected;
    this.emit({ type: 'status', connected });
  }

  emit(message) {
    if (message.type === 'online') this.online = message.count;
    this.listeners.forEach((listener) => listener(message));
  }

  // Returns a function that unsubscribes (handy as a useEffect cleanup)
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export const live = new LiveSocket();
