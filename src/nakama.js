import { Client } from '@heroiclabs/nakama-js';
import { v4 as uuidv4 } from 'uuid';

class Nakama {
  constructor() {
    this.client = null;
    this.session = null;
    this.socket = null;
    this.matchID = null;
  }

  async authenticate() {
    this.client = new Client('defaultkey', 'localhost', '7350');
    this.client.ssl = false;

    let deviceId = localStorage.getItem('deviceId');
    if (!deviceId) {
      deviceId = uuidv4();
      localStorage.setItem('deviceId', deviceId);
    }

    this.session = await this.client.authenticateDevice(
      deviceId,
      true,
      `Player_${deviceId.substring(0, 4)}`,
    );
    localStorage.setItem('user_id', this.session.user_id);

    const trace = false;
    this.socket = this.client.createSocket(this.client.ssl, trace);

    await this.socket.connect(this.session);
  }

  async findMatch() {
    const matches = await this.client.rpc(this.session, 'find_match', '{}');

    this.matchID = matches.payload.matchIds[0];
    await this.socket.joinMatch(this.matchID);
  }

  async makeMove(index) {
    const data = { position: index };
    const encoder = new TextEncoder();
    const encodedData = encoder.encode(JSON.stringify(data));

    await this.socket.sendMatchState(this.matchID, 1, encodedData);
  }

  async leaveMatch() {
    if (!this.matchID) return;

    await this.socket.leaveMatch(this.matchID);
    this.matchID = null;
  }
}

export default new Nakama();
