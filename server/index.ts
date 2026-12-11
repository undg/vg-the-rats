import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { GameRoom } from "./room";

const server = new Server({ transport: new WebSocketTransport() });
server.define("game", GameRoom);
server.listen(2567, "0.0.0.0");
console.log("Game server listening on port 2567");
