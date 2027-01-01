"""Native Linux display for Lynxtron's windowless runtime."""
import atexit
import json
import os
import shutil
import sys
import tempfile
import tkinter as tk
from functools import lru_cache
from pathlib import Path
from xml.sax.saxutils import escape
from PIL import Image, ImageDraw, ImageTk

ART = Path(__file__).with_name("art")


def add_fonts():
    """Let Tk find the word game's typefaces without installing them."""
    if not (ART / "word" / "font_head.ttf").exists():
        return
    config = Path(tempfile.mkdtemp(prefix="solitaire-fonts-")) / "fonts.conf"
    config.write_text(
        '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>'
        '<include ignore_missing="yes">/etc/fonts/fonts.conf</include>'
        f"<dir>{escape(str(ART / 'word'))}</dir></fontconfig>",
        encoding="utf-8",
    )
    os.environ["FONTCONFIG_FILE"] = str(config)
    atexit.register(shutil.rmtree, config.parent, ignore_errors=True)


add_fonts()
root = tk.Tk()
root.geometry(f"{sys.argv[1]}x{sys.argv[2]}")
root.minsize(850, 690)
canvas = tk.Canvas(root, bg="#101d35", highlightthickness=0)
canvas.pack(fill="both", expand=True)
board = None
pending = b""


visible = []


def load_image(name, w, h):
    file = ART / (name + ".png")
    if not file.exists():
        file = file.with_suffix(".jpg")
    with Image.open(file) as image:
        rgba = image.convert("RGBA")
        return ImageTk.PhotoImage(rgba.resize((w, h), Image.Resampling.LANCZOS))


def rgba(color):
    value = color.lstrip("#")
    return tuple(int(value[i:i+2], 16) for i in range(0, len(value), 2)) + ((255,) if len(value) == 6 else ())


@lru_cache(maxsize=600)
def panel(w, h, fill, to, stroke, line, radius):
    """A rounded rectangle, optionally shaded top to bottom, drawn at twice the size."""
    size = (w * 2, h * 2)
    top = rgba(fill)
    bottom = rgba(to) if to else top
    image = Image.new("RGBA", size)
    draw_on = ImageDraw.Draw(image)
    if to:
        shade = Image.new("RGBA", (1, size[1]))
        for row in range(size[1]):
            t = row / max(1, size[1] - 1)
            shade.putpixel((0, row), tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)))
        mask = Image.new("L", size)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size[0]-1, size[1]-1), radius*2, fill=255)
        image.paste(shade.resize(size), (0, 0), mask)
    else:
        draw_on.rounded_rectangle((0, 0, size[0]-1, size[1]-1), radius*2, fill=top)
    if stroke:
        draw_on.rounded_rectangle((0, 0, size[0]-1, size[1]-1), radius*2, outline=rgba(stroke),
                                  width=max(1, line*2))
    return ImageTk.PhotoImage(image.resize((w, h), Image.Resampling.LANCZOS))


sprite = lru_cache(maxsize=600)(load_image)
background = lru_cache(maxsize=1)(load_image)


def draw(event=None):
    if not board or press:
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
    if board["title"] != "Lettertop":
        canvas.create_line(0, top + 72*scale, width, top + 72*scale, fill="#344b60")
    for item in board["layers"]:
        # Tk cannot fade, so what is nearly gone is left out.
        if item.get("alpha", 1) < 0.25:
            continue
        x = round(left + item["x"] * scale)
        y = round(top + item["y"] * scale)
        w, h = round(item["w"] * scale), round(item["h"] * scale)
        action = item.get("id")
        tags = () if action is None else (f"tap{action}",)
        if item.get("timer"):
            tags = ("timer",)
        if item.get("box"):
            box = item["box"]
            radius = min(round(box.get("radius", 0) * scale), min(w, h) // 2)
            image = panel(max(1, w), max(1, h), box["fill"], box.get("to"), box.get("stroke"),
                          max(1, round(box.get("line", 1) * scale)), radius)
            visible.append(image)
            canvas.create_image(x, y, image=image, anchor="nw", tags=tags)
        elif item.get("art"):
            image = sprite(item["art"], w, h)
            visible.append(image)
            canvas.create_image(x, y, image=image, anchor="nw", tags=tags)
        else:
            left_aligned = item.get("align") == "left"
            family = "DejaVu Sans"
            if board["title"] == "Lettertop":
                family = "Baloo 2" if item["size"] >= 15 or len(item["text"]) <= 2 else "Nunito"
            canvas.create_text(x if left_aligned else x+w/2, y+h/2, text=item["text"],
                               fill=item["color"], anchor="w" if left_aligned else "center",
                               font=(family, -max(1, round(item["size"]*scale)), "bold"),
                               tags=tags)


def target(event):
    for item in reversed(canvas.find_overlapping(event.x, event.y, event.x, event.y)):
        for tag in canvas.gettags(item):
            if tag.startswith("tap"):
                return tag[3:]


press = None


def start(event):
    global press, hovered
    if hovered is not None:
        hovered = None
        print("hover", flush=True)
    action = target(event)
    if action is None:
        return
    run = next((layer["run"] for layer in board["layers"]
                if layer.get("id") == int(action) and "run" in layer), [])
    press = (event.x, event.y, action, run, [])


def move(event):
    if not press:
        return
    x, y, _, run, sprites = press
    dx, dy = event.x-x, event.y-y
    if not sprites and abs(dx)+abs(dy) > 5:
        for action in run:
            for item in canvas.find_withtag(f"tap{action}"):
                sprites.append((item, *canvas.coords(item)))
                canvas.tag_raise(item)
    for item, left, top in sprites:
        canvas.coords(item, left+dx, top+dy)


def release(event):
    global press
    if not press:
        return
    move(event)
    x, y, action, run, sprites = press
    press = None
    if sprites:
        for item, _, _ in sprites:
            canvas.itemconfigure(item, state="hidden")
        dest = target(event)
        if dest is not None and int(dest) not in run:
            print("drop", action, dest, flush=True)
    elif target(event) == action:
        print(action, flush=True)
    draw()


def keyboard(event):
    global press
    if event.keysym == "Escape":
        press = None
        draw()
    if press:
        return
    typing = board and board["title"] == "Lettertop"
    if typing and not event.state & 4:
        if len(event.keysym) == 1 and event.keysym.isascii() and event.keysym.isalpha():
            print("type" + event.keysym.lower(), flush=True)
            return
        extra = {"backspace": "back", "space": "turn"}.get(event.keysym.lower())
        if extra:
            print(extra, flush=True)
            return
    if event.state & 4:
        keys = {"z":"undo", "a":"auto", "plus":"in", "equal":"in", "minus":"out",
                "0":"reset", "comma":"options", "i":"stats", "kp_add":"in", "kp_subtract":"out"}
    else:
        keys = {"f2":"new", "h":"hint", "escape":"close", "return":"save", "f1":"help"}
    command = keys.get(event.keysym.lower())
    if command:
        print(command, flush=True)


hovered = None


def hover(event):
    global hovered
    action = target(event)
    canvas.configure(cursor="hand2" if action is not None else "")
    if board and board["title"] == "Lettertop":
        # The word game lifts and explains things itself, in table coordinates.
        if action != hovered and not press:
            hovered = action
            scale = min(canvas.winfo_width() / 900, canvas.winfo_height() / 700)
            x = (event.x - (canvas.winfo_width() - 900 * scale) / 2) / scale
            y = (event.y - (canvas.winfo_height() - 700 * scale) / 2) / scale
            print("away" if action is None else f"at {round(x)} {round(y)}", flush=True)
        return
    # Report the face-up card under the mouse; the game delays and draws highlights.
    card = None
    if action is not None and board:
        card = next((action for layer in board["layers"]
                     if str(layer.get("id")) == action and "card" in layer), None)
    if card != hovered:
        hovered = card
        print("hover" if card is None else f"hover {card}", flush=True)


def leave(event):
    global hovered
    if hovered is not None:
        hovered = None
        print("away" if board and board["title"] == "Lettertop" else "hover", flush=True)


def receive(fd, mask):
    global board, pending
    chunk = os.read(fd, 65536)
    if not chunk:
        root.destroy()
        return
    pending += chunk
    while b"\n" in pending:
        line, pending = pending.split(b"\n", 1)
        incoming = json.loads(line)
        if board and len(incoming["layers"]) == len(board["layers"]):
            # A clock tick should not repaint the deck or interrupt a drag.
            changes = [new for old, new in zip(board["layers"], incoming["layers"]) if old != new]
            if all(item.get("timer") for item in changes):
                for item in changes:
                    canvas.itemconfigure("timer", text=item["text"])
                board = incoming
                continue
        board = incoming
        draw()


resize_timer = None


def resize(event):
    global resize_timer
    if resize_timer is not None:
        root.after_cancel(resize_timer)
    resize_timer = root.after(45, draw)


canvas.bind("<Configure>", resize)
canvas.bind("<Button-1>", start)
canvas.bind("<B1-Motion>", move)
canvas.bind("<ButtonRelease-1>", release)
root.bind("<KeyPress>", keyboard)
canvas.bind("<Motion>", hover)
canvas.bind("<Leave>", leave)
root.createfilehandler(sys.stdin.fileno(), tk.READABLE, receive)
root.mainloop()
