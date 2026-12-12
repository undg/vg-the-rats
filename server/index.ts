import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { GameRoom } from "./room";
import { LevelStore } from "./level-store";
import { levelApi } from "./level-api";

const transport = new WebSocketTransport();
transport.getExpressApp().use("/api/levels", levelApi(new LevelStore(process.env.LEVEL_DATA_DIR || "data/levels")));
const server = new Server({ transport });
server.define("game", GameRoom);
server.listen(2567, "0.0.0.0");
console.log("Game server listening on port 2567");
