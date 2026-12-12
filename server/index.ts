import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { GameRoom } from "./room";
import { levels, levelSaved } from "./levels";
import { levelApi } from "./level-api";

const transport = new WebSocketTransport();
transport.getExpressApp().use("/api/levels", levelApi(levels, levelSaved));
const server = new Server({ transport });
server.define("game", GameRoom).filterBy(["level"]);
server.listen(2567, "0.0.0.0");
console.log("Game server listening on port 2567");
