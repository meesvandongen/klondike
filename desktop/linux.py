"""Native Linux display for Lynxtron's windowless runtime."""
import json
import os
import sys
import tkinter as tk

root = tk.Tk()
root.geometry(f"{sys.argv[1]}x{sys.argv[2]}")
root.minsize(850, 690)
canvas = tk.Canvas(root, bg="#075548", highlightthickness=0)
canvas.pack(fill="both", expand=True)
board = None
pending = b""


def draw(event=None):
    if not board:
        return
    canvas.delete("all")
    width, height = canvas.winfo_width(), canvas.winfo_height()
    scale = min(width / 850, height / 690)
    left = (width - 840 * scale) / 2

    def text(x, y, value, size=16, color="white", anchor="center"):
        canvas.create_text(left + x * scale, y * scale, text=value, anchor=anchor,
                           fill=color, font=("DejaVu Sans", -max(1, int(size * scale)), "bold"))

    def box(x, y, w, h, color, action):
        item = canvas.create_rectangle(left + x * scale, y * scale,
                                       left + (x+w) * scale, (y+h) * scale,
                                       fill=color, outline="#063b36")
        if action is not None:
            canvas.addtag_withtag(f"tap{action}", item)

    root.title(board["title"])
    text(8, 27, board["title"], 21, "#fff3cc", "w")
    for i, (label, action) in enumerate(board["buttons"]):
        x = 172 + i * 165
        box(x, 8, 157, 38, "#ffdfa2", action)
        text(x+78, 27, label, 15, "#183837")
    text(420, 63, board["info"], 15, "#ffdfa2")
    text(420, 88, board["status"], 15)
    for card in board["cards"]:
        x, y, face = card["x"], card["y"], card["face"]
        color = "#ffe198" if card["active"] else "#fffcf3" if face else "#234879"
        box(x, y, 76, 104, color, card["id"])
        if face:
            suit = dict(S="♠", H="♥", D="♦", C="♣")[face[-1]]
            ink = "#b82240" if face[-1] in "HD" else "#152539"
            text(x+5, y+13, face[:-1]+suit, 18, ink, "w")
            text(x+38, y+58, suit, 40, ink)
        else:
            text(x+38, y+52, card["label"] or "◆", 15)


def click(event):
    for item in reversed(canvas.find_overlapping(event.x, event.y, event.x, event.y)):
        for tag in canvas.gettags(item):
            if tag.startswith("tap"):
                print(tag[3:], flush=True)
                return


def receive(fd, mask):
    global board, pending
    chunk = os.read(fd, 65536)
    if not chunk:
        root.destroy()
        return
    pending += chunk
    while b"\n" in pending:
        line, pending = pending.split(b"\n", 1)
        board = json.loads(line)
        draw()


canvas.bind("<Configure>", draw)
canvas.bind("<Button-1>", click)
root.createfilehandler(sys.stdin.fileno(), tk.READABLE, receive)
root.mainloop()
