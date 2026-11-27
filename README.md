# Jamboree Night

A family scoreboard for Mario Party Jamboree, made for phones and computers.

- **Standings:** who's 1st to 4th, with wins, win rate, average place, stars, current streaks and the last 5 finishes.
- **Games:** every game with board, mode, turns, finishing order, stars, coins and notes. Tap a game to edit or delete it.
- **Stats:** player cards with badges, wins over time, finishing places, head to head, records and board winners.
- **Players:** rename characters, change colors, export all games as CSV.

`app.html` is the page itself. When hosted as a shared Claude page it keeps one live scoreboard for everyone;
opened any other way it saves games in that browser. `python3 build.py` makes a standalone `index.html`.
