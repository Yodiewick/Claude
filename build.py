"""Bundle Hora into a single self-contained HTML body (for hosting as one file).
Usage: python3 build.py OUTPUT.html"""
import re, sys
src = open("index.html").read()
css = open("styles.css").read()
body = re.search(r"<body>(.*)</body>", src, re.S).group(1)
body = re.sub(r'<script src="([^"]+)"></script>', lambda m: "<script>\n" + open(m.group(1)).read() + "\n</script>", body)
head = """<title>Hora</title>
<meta name="theme-color" content="#0b0d12">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@200;300;400;500;600;700&display=swap" rel="stylesheet">
<style>
""" + css + "</style>\n"
open(sys.argv[1], "w").write(head + body)
