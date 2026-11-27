"""Wrap app.html (the published page body) into a standalone index.html."""
src = open("app.html").read()
open("index.html", "w").write(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '<meta name="theme-color" content="#0d0b1f">\n</head>\n<body>\n' + src + '\n</body>\n</html>\n')
