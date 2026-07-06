import { Player } from "../player/player";

export class Scoreboard {
  public static Init() {
    mod.SetScoreboardHeader(
      mod.Message(mod.stringkeys.scoreboard.headerTeam1),
      mod.Message(mod.stringkeys.scoreboard.headerTeam2),
    );

    mod.SetScoreboardColumnNames(
      mod.Message(mod.stringkeys.scoreboard.columnKills),
      mod.Message(mod.stringkeys.scoreboard.columnAssists),
      mod.Message(mod.stringkeys.scoreboard.columnDeaths),
      mod.Message(mod.stringkeys.scoreboard.columnOrdersFollowed),
      mod.Message(mod.stringkeys.scoreboard.columnScore),
    );

    mod.SetScoreboardColumnWidths(15, 15, 15, 20, 20);

    mod.SetScoreboardSorting(4, false);
  }

  public static UpdatePlayer(player: mod.Player): void {
    const ps = Player.GetOrCreate(player);
    if (ps === null) return;

    const scoreValues = ps.GetScoreValues();

    mod.SetScoreboardPlayerValues(
      player,
      scoreValues.kills,
      scoreValues.assists,
      scoreValues.deaths,
      scoreValues.ordersFollowed,
      scoreValues.score,
    );
  }

  public static UpdateAllPlayers(): void {
    const allPlayers = mod.AllPlayers();
    const playerCount = mod.CountOf(allPlayers);

    for (let i = 0; i < playerCount; i++) {
      const player = mod.ValueInArray(allPlayers, i);
      if (!mod.IsPlayerValid(player)) continue;

      Scoreboard.UpdatePlayer(player);
    }
  }
}
