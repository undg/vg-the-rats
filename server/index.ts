import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { GameRoom } from "./room";
import { levels, levelEdits } from "./levels";
import { levelApi } from "./level-api";

const transport = new WebSocketTransport();
transport.getExpressApp().use("/api/levels", levelApi(levels, levelEdits));
const server = new Server({ transport });
server.define("game", GameRoom).filterBy(["level"]);
const port = Number(process.env.GAME_SERVER_PORT ?? 2567);
server.listen(port, "0.0.0.0");
console.log(`Game server listening on port ${port}`);
