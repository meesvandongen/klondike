"""Native Linux display for Lynxtron's windowless runtime."""
import json
import os
import sys
import tkinter as tk
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageTk

root = tk.Tk()
root.geometry(f"{sys.argv[1]}x{sys.argv[2]}")
root.minsize(850, 690)
canvas = tk.Canvas(root, bg="#101d35", highlightthickness=0)
canvas.pack(fill="both", expand=True)
board = None
pending = b""


ART = Path(__file__).with_name("art")
visible = []


def load_image(name, w, h):
    with Image.open(ART / (name + ".png")) as image:
        rgba = image.convert("RGBA")
        return ImageTk.PhotoImage(rgba.resize((w, h), Image.Resampling.LANCZOS))


sprite = lru_cache(maxsize=80)(load_image)
background = lru_cache(maxsize=1)(load_image)


def draw(event=None):
    if not board:
        return
    width, height = canvas.winfo_width(), canvas.winfo_height()
    if min(width, height) < 2:
        return
    scale = min(width / 900, height / 700)
    left, top = (width - 900 * scale) / 2, (height - 700 * scale) / 2
    canvas.delete("all")
    visible.clear()
    if root.title() != board["title"]:
        root.title(board["title"])
        root.iconphoto(True, tk.PhotoImage(file=str(ART.parent / "output" / "linux-icon.png")))
    sky = background("sky", width, height)
    visible.append(sky)
    canvas.create_image(0, 0, image=sky, anchor="nw")
    canvas.create_line(0, top + 72*scale, width, top + 72*scale, fill="#344b60")
    for item in board["layers"]:
        x = round(left + item["x"] * scale)
        y = round(top + item["y"] * scale)
        w, h = round(item["w"] * scale), round(item["h"] * scale)
        action = item.get("id")
        tags = () if action is None else (f"tap{action}",)
        if "art" in item:
            image = sprite(item["art"], w, h)
            visible.append(image)
            canvas.create_image(x, y, image=image, anchor="nw", tags=tags)
        else:
            canvas.create_text(x+w/2, y+h/2, text=item["text"], fill=item["color"],
                               font=("DejaVu Sans", -round(item["size"]*scale), "bold"), tags=tags)


def target(event):
    for item in reversed(canvas.find_overlapping(event.x, event.y, event.x, event.y)):
        for tag in canvas.gettags(item):
            if tag.startswith("tap"):
                return tag[3:]


def click(event):
    action = target(event)
    if action is not None:
        print(action, flush=True)


def hover(event):
    canvas.configure(cursor="hand2" if target(event) is not None else "")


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


resize_timer = None


def resize(event):
    global resize_timer
    if resize_timer is not None:
        root.after_cancel(resize_timer)
    resize_timer = root.after(45, draw)


canvas.bind("<Configure>", resize)
canvas.bind("<Button-1>", click)
canvas.bind("<Motion>", hover)
root.createfilehandler(sys.stdin.fileno(), tk.READABLE, receive)
root.mainloop()
