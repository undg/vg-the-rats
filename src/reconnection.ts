import { ErrorCode, MatchMakeError, type Client, type Room } from "@colyseus/sdk";

export async function joinOrReconnect(client: Client, token: string | null) {
  if (!token) return client.joinOrCreate("game");
  try {
    return await client.reconnect(token);
  } catch (error) {
    if (!(error instanceof MatchMakeError) || (error.code !== ErrorCode.MATCHMAKE_EXPIRED && error.code !== ErrorCode.MATCHMAKE_INVALID_ROOM_ID)) throw error;
    return client.joinOrCreate("game");
  }
}

export function resumeAfterReconnect(room: Room, saveToken: (token: string) => void) {
  // The SDK updates the token and acknowledges the join after onReconnect returns.
  queueMicrotask(() => {
    saveToken(room.reconnectionToken);
    room.send("resume");
  });
}
