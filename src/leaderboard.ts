import "./leaderboard.css";

type Player = { id: string; name: string; color: string; score: number };

export function createLeaderboard() {
  const board = document.createElement("section");
  board.className = "leaderboard";
  board.setAttribute("aria-label", "Leaderboard");
  board.hidden = true;
  const list = document.createElement("ol");
  board.appendChild(list);
  document.body.appendChild(board);
  const entries = new Map<string, { row: HTMLLIElement; icon: HTMLElement; name: HTMLElement; score: HTMLElement }>();

  return (players: Player[]) => {
    const ids = new Set(players.map((player) => player.id));
    for (const [id, entry] of entries) {
      if (!ids.has(id)) { entry.row.remove(); entries.delete(id); }
    }
    for (const player of [...players].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))) {
      let entry = entries.get(player.id);
      if (!entry) {
        const row = document.createElement("li");
        const heading = document.createElement("div");
        heading.className = "leaderboard-player";
        const icon = document.createElement("span");
        icon.className = "leaderboard-mouse";
        icon.setAttribute("aria-hidden", "true");
        const name = document.createElement("span");
        name.className = "leaderboard-name";
        const score = document.createElement("div");
        score.className = "leaderboard-score";
        heading.append(icon, name);
        row.append(heading, score);
        entry = { row, icon, name, score };
        entries.set(player.id, entry);
      }
      entry.icon.style.color = player.color;
      entry.name.textContent = player.name;
      entry.score.textContent = `Score: ${player.score}`;
      list.appendChild(entry.row);
    }
    board.hidden = players.length === 0;
  };
}
