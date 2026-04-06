from pathlib import Path

from PIL import Image, ImageDraw


SIZE = 256
OUTLINE = "#7E3024"
RED = "#FF6650"
RED_DARK = "#D94738"
WHITE = "#FFFFFF"


def rr(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def new_canvas():
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def draw_rock():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    rr(draw, (46, 108, 210, 198), 34, RED_DARK)
    rr(draw, (56, 90, 200, 180), 34, RED, OUTLINE, 6)
    rr(draw, (78, 54, 106, 120), 18, RED, OUTLINE, 6)
    rr(draw, (110, 48, 138, 120), 18, RED, OUTLINE, 6)
    rr(draw, (142, 52, 170, 120), 18, RED, OUTLINE, 6)
    rr(draw, (174, 60, 198, 126), 18, RED, OUTLINE, 6)
    draw.arc((120, 102, 184, 160), 210, 320, fill=OUTLINE, width=6)
    return img


def draw_scissors():
    img = draw_rock()
    draw = ImageDraw.Draw(img)
    draw.ellipse((126, 118, 152, 144), outline=WHITE, width=6)
    draw.ellipse((154, 130, 180, 156), outline=WHITE, width=6)
    draw.line((142, 132, 196, 84), fill=WHITE, width=7)
    draw.line((152, 142, 206, 112), fill=WHITE, width=7)
    return img


def draw_paper():
    img = new_canvas()
    draw = ImageDraw.Draw(img)
    rr(draw, (90, 130, 166, 204), 22, RED_DARK)
    rr(draw, (82, 104, 174, 188), 24, RED, OUTLINE, 6)
    rr(draw, (76, 42, 96, 126), 16, RED, OUTLINE, 6)
    rr(draw, (100, 36, 120, 126), 16, RED, OUTLINE, 6)
    rr(draw, (124, 34, 144, 126), 16, RED, OUTLINE, 6)
    rr(draw, (148, 40, 168, 126), 16, RED, OUTLINE, 6)
    draw.line((102, 104, 102, 160), fill=OUTLINE, width=5)
    draw.line((126, 100, 126, 162), fill=OUTLINE, width=5)
    draw.line((150, 104, 150, 160), fill=OUTLINE, width=5)
    return img


def main():
    root = Path(__file__).resolve().parents[1]
    out = root / "images"
    draw_rock().save(out / "gesture-rock.png")
    draw_scissors().save(out / "gesture-scissors.png")
    draw_paper().save(out / "gesture-paper.png")
    print("generated gesture icons")


if __name__ == "__main__":
    main()
