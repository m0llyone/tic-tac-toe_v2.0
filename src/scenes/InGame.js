import CONFIG from '../config';
import Nakama from '../nakama';

export default class InGame extends Phaser.Scene {
  constructor() {
    super('in-game');
    this.INDEX_TO_POS = null;
    this.headerText = null;
    this.gameStarted = false;
    this.playerTurn = false;
    this.phaser = this;
    this.playerSymbol = null;
    this.symbolsGroup = null;
  }

  updateBoard(board) {
    if (this.symbolsGroup) {
      this.symbolsGroup.clear(true, true);
    }

    this.symbolsGroup = this.add.group();

    board.forEach((element, index) => {
      let pos = this.INDEX_TO_POS[index];

      if (element === 'X') {
        this.symbolsGroup.add(this.phaser.add.image(pos.x, pos.y, 'X'));
      } else if (element === 'O') {
        this.symbolsGroup.add(this.phaser.add.image(pos.x, pos.y, 'O'));
      }
    });
  }

  updateTurn(data) {
    this.updateBoard(data.board);

    const currentTurn = data.currentturn;
    this.playerTurn = currentTurn === this.playerSymbol;

    if (this.playerTurn) {
      this.headerText.setText('Your turn!');
    } else {
      this.headerText.setText('Opponents turn!');
    }
  }

  setPlayerTurn(data) {
    const userId = localStorage.getItem('user_id');
    this.playerSymbol = data.playermarks[userId];

    const currentTurn = data.currentturn;
    this.playerTurn = currentTurn === this.playerSymbol;

    if (this.playerTurn) {
      this.headerText.setText('Your turn!');
    } else {
      this.headerText.setText('Opponents turn!');
    }
  }

  cleanup() {
    if (Nakama.socket) {
      Nakama.socket.onmatchdata = null;
      Nakama.socket.onmatchpresence = null;
    }

    if (Nakama.matchID) {
      Nakama.leaveMatch().catch((err) => console.error('Error leaving match:', err));
    }

    this.gameStarted = false;
    this.playerTurn = false;
    this.playerSymbol = null;
    this.localBoard = Array(9).fill(null);

    if (this.symbolsGroup) {
      this.symbolsGroup.clear(true, true);
    }
  }

  opponentLeft() {
    this.headerText.setText('Opponent has left');
    this.gameStarted = false;

    setTimeout(() => {
      this.cleanup();
      window.location.reload();
    }, 3000);
  }

  endGame(data) {
    this.updateBoard(data.board);
    this.gameStarted = false;

    const overlay = this.add.rectangle(
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH,
      CONFIG.HEIGHT,
      0x000000,
      0.5,
    );

    let message = '';
    if (data.winner === 'draw') {
      message = 'Tie';
    } else if (data.winner === this.playerSymbol) {
      message = 'You win!';
    } else {
      message = 'You lose..';
    }

    const resultText = this.add
      .text(CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, message, {
        fontFamily: 'Arial',
        fontSize: '48px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    setTimeout(() => {
      this.cleanup();
      location.reload();
    }, 3000);
  }

  nakamaListener() {
    Nakama.socket.onmatchdata = (result) => {
      const decoder = new TextDecoder();
      const jsonString = decoder.decode(result.data);
      const data = JSON.parse(jsonString);

      switch (result.op_code) {
        case 1:
          break;
        case 2:
          this.updateTurn(data);
          break;

        case 3:
          this.gameStarted = true;
          this.setPlayerTurn(data);
          this.updateBoard(data.board);
          break;

        case 4:
          this.endGame(data);
          break;

        case 5:
          if (data.error) {
            this.headerText.setText(data.error);
          }
          break;
        default:
          console.warn('Unknown op_code received:', result.op_code);
          break;
      }
    };

    Nakama.socket.onmatchpresence = (presence) => {
      if (presence.leaves && presence.leaves.length > 0) {
        this.opponentLeft();
      }
    };
  }

  preload() {
    this.load.image('X', 'assets/X.png');
    this.load.image('O', 'assets/O.png');
  }

  create() {
    this.nakamaListener();

    this.headerText = this.add
      .text(CONFIG.WIDTH / 2, 125, 'Waiting for game to start', {
        fontFamily: 'Arial',
        fontSize: '36px',
      })
      .setOrigin(0.5);

    const gridWidth = 300;
    const gridCellWidth = gridWidth / 3;

    const grid = this.add.grid(
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      gridWidth,
      gridWidth,
      gridCellWidth,
      gridCellWidth,
      0xffffff,
      0,
      0xffca27,
    );

    const gridCenterX = grid.getCenter().x;
    const gridCenterY = grid.getCenter().y;

    const topY = gridCenterY - gridCellWidth;
    const bottomY = gridCenterY + gridCellWidth;

    const gridLeft = gridCenterX - gridCellWidth;
    const gridRight = gridCenterX + gridCellWidth;

    this.INDEX_TO_POS = {
      0: { x: gridLeft, y: topY },
      1: { x: gridCenterX, y: topY },
      2: { x: gridRight, y: topY },
      3: { x: gridLeft, y: gridCenterY },
      4: { x: gridCenterX, y: gridCenterY },
      5: { x: gridRight, y: gridCenterY },
      6: { x: gridLeft, y: bottomY },
      7: { x: gridCenterX, y: bottomY },
      8: { x: gridRight, y: bottomY },
    };

    for (let i = 0; i < 9; i++) {
      const pos = this.INDEX_TO_POS[i];
      this.add
        .rectangle(pos.x, pos.y, gridCellWidth, gridCellWidth)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', async () => {
          if (this.gameStarted && this.playerTurn) {
            console.log('Cell clicked:', i);
            if (this.gameStarted && this.playerTurn) {
              Nakama.makeMove(i);
            }
          }
        });
    }

    const leaveBtn = this.add
      .rectangle(CONFIG.WIDTH / 2, 700, 200, 50, 0xff4444)
      .setInteractive({ useHandCursor: true });

    const leaveBtnText = this.add
      .text(CONFIG.WIDTH / 2, 700, 'Leave Match', {
        fontFamily: 'Arial',
        fontSize: '24px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    leaveBtn.on('pointerdown', () => {
      this.cleanup();
      location.reload();
    });

    leaveBtn.on('pointerover', () => {
      leaveBtn.setScale(1.1);
      leaveBtnText.setScale(1.1);
    });

    leaveBtn.on('pointerout', () => {
      leaveBtn.setScale(1);
      leaveBtnText.setScale(1);
    });

    this.symbolsGroup = this.add.group();
  }
}
