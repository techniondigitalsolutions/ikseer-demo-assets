"""Regenerate the Ikseer hero packshots and WebP artwork from the repository root."""
from functools import lru_cache
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFilter, ImageOps


HERE = Path(__file__).resolve().parent
# The theme shows every banner at 12:5 from 768px ("Standard" in the merchant guide) and at 4:5 on
# phones ("Portrait"). Desktop scenes are laid out on a 1920 x 720 grid and centred on the taller
# canvas with Y_SHIFT; the tablet crop is the desktop render scaled down.
SIZES = {"desktop": (1920, 800), "tablet": (1280, 533), "mobile": (900, 1125)}
Y_SHIFT = {"desktop": 40, "tablet": 0, "mobile": 0}
shift = 0
PORCELAIN = "#F5F7F6"
MIST = "#E6EFEC"
TEAL = "#0E6F6A"
LANCZOS = Image.Resampling.LANCZOS


# Each position gives the centre and baseline of the opaque package, independently of its shadow.
SKINCARE = {
    "desktop": (
        [(257, 551, 371, 76, 50), (1659, 551, 380, 82, 50)],
        [(137, 547, 350), (1782, 551, 359), (366, 554, 309),
         (241, 575, 142), (1574, 574, 172)],
    ),
    "tablet": (
        [(127, 524, 216, 71, 47), (1154, 524, 216, 71, 47)],
        [(66, 522, 246), (1210, 527, 235), (162, 525, 212),
         (117, 543, 103), (1126, 543, 114)],
    ),
    # Mobile: the storefront puts the text card over the top half, so products fill the lower half.
    "mobile": (
        [(450, 1012, 820, 74, 30)],
        [(178, 1000, 300), (722, 1000, 300), (450, 990, 330),
         (300, 1046, 170), (600, 1046, 225)],
    ),
}
SKINCARE_SKUS = ["IK-SU-01", "IK-SK-05", "IK-SK-02", "IK-SK-03", "IK-SK-08"]

SUPPLEMENTS = {
    "desktop": ((960, 566, 582, 107, 54), (960, 534, 285, 68, 35),
                [(960, 529, 350), (780, 576, 278), (1140, 577, 285)]),
    "tablet": ((640, 550, 572, 97, 53), (640, 516, 263, 64, 36),
               [(640, 510, 330), (465, 560, 260), (816, 561, 269)]),
    # Mobile: lower half only; the text card covers the top half on phones.
    "mobile": ((450, 988, 761, 125, 70), (450, 936, 344, 90, 53),
               [(450, 929, 380), (240, 996, 286), (660, 1000, 300)]),
}
SUPPLEMENT_SKUS = ["IK-VI-03", "IK-VI-01", "IK-VI-05"]

COLDCHAIN = {
    "desktop": ((993, 549, 1116, 137, 56), (1060, 462, 601, 97, 84),
                (1060, 453, 482), (658, 571, 337), (1440, 552, 305)),
    "tablet": ((650, 544, 1005, 120, 57), (712, 452, 513, 89, 86),
               (712, 443, 416), (353, 561, 291), (1014, 550, 274)),
    "mobile": ((450, 867, 758, 132, 66), (450, 660, 636, 112, 209),
               (450, 651, 551), (318, 900, 343), (676, 907, 250)),
}
COLDCHAIN_SKUS = ["IK-ME-16", "IK-ME-15", "IK-ME-13"]


def gradient(size, top, bottom):
    ramp = Image.linear_gradient("L").resize(size)
    return ImageOps.colorize(ramp, top, bottom)


@lru_cache
def glow(strength):
    # Pillow's radial ramp reaches about 180 at the midpoint of each edge.
    values = [round(strength * max(0, 1 - (value / 179) ** 2) ** 3) for value in range(256)]
    return Image.radial_gradient("L").point(values)


def wash(image, center, radius, color, strength):
    """Blend a diffuse elliptical highlight or shadow into the set."""
    x, y = center
    rx, ry = radius
    mask = glow(strength).resize((2 * rx, 2 * ry), Image.Resampling.BICUBIC)
    image.paste(color, (x - rx, y - ry, x + rx, y + ry), mask)


def studio(size, wall, floor, key):
    width, height = size
    image = gradient(size, wall, floor)
    wash(image, key, (width * 3 // 5, height), "#FFFFFF", 187)
    wash(image, (width // 2, height), (width // 2, height // 3), PORCELAIN, 133)
    return image


def light_band(image, corners, strength):
    mask = Image.new("L", image.size)
    ImageDraw.Draw(mask).polygon(corners, fill=strength)
    image.paste("#FFFFFF", (0, 0, *image.size), mask.filter(ImageFilter.GaussianBlur(26)))


def glass(image, box, top, bottom, *, round_top=False):
    """Paint a frosted glass panel with a soft bevel."""
    left, upper, right, lower = box
    upper, lower = upper + shift, lower + shift
    width, height = right - left, lower - upper
    mask = Image.new("L", (width * 2, height * 2))
    draw = ImageDraw.Draw(mask)
    w, h = mask.size
    if round_top:
        draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=width, fill=238)
        draw.rectangle((0, h // 2, w - 1, h - 1), fill=238)
        draw.arc((2, 2, w - 3, w - 3), 180, 360, fill=255, width=3)
        draw.line((2, width, 2, h - 1), fill=255, width=3)
    else:
        draw.ellipse((0, 0, w - 1, h - 1), fill=235)
        draw.ellipse((2, 2, w - 3, h - 3), outline=255, width=3)
    texture = gradient((width, height), top, bottom)
    wash(texture, (width // 4, 0), (width, height // 2), "#FFFFFF", 159)
    image.paste(texture, (left, upper), mask.resize(texture.size, LANCZOS))


def platform(image, x, y, width, depth, height, *, cool=False, ticks=False):
    """Build an elliptical display stand with a lit top and a softly shaded edge."""
    y += shift
    wash(image, (x + width // 25, y + height + depth // 3),
         (width * 3 // 5, depth * 2 // 3), "#36555A" if cool else "#435E56", 59)
    size = (width, depth + height)

    def silhouette(top_only):
        mask = Image.new("L", (width * 2, size[1] * 2))
        draw = ImageDraw.Draw(mask)
        if not top_only:
            draw.ellipse((0, height * 2, width * 2 - 1, size[1] * 2 - 1), fill=255)
            draw.rectangle((0, depth, width * 2 - 1, depth + height * 2), fill=255)
        draw.ellipse((0, 0, width * 2 - 1, depth * 2 - 1), fill=255)
        return mask.resize(size, LANCZOS)

    side = gradient(size, "#EFF6F5" if cool else "#E7EFEB", "#AFC7CA" if cool else "#B0C8BE")
    wash(side, (width // 4, depth), (width // 2, size[1]), "#FAFCFC", 137)
    origin = (x - width // 2, y - depth // 2)
    image.paste(side, origin, silhouette(False))
    top = gradient(size, "#E0EDEF" if cool else MIST, "#FCFEFD")
    wash(top, (width // 3, depth), (width // 2, depth), "#FFFFFF", 149)
    image.paste(top, origin, silhouette(True))

    if ticks:
        draw = ImageDraw.Draw(image)
        line_y = y + depth // 2 + min(13, height // 4)
        step = max(7, width // 58)
        span = 7 * step
        draw.line((x - span, line_y, x + span, line_y), fill="#8DB0A8")
        for mark in range(-7, 8):
            length = 8 if mark % 4 == 0 else 5 if mark % 2 == 0 else 3
            draw.line((x + mark * step, line_y, x + mark * step, line_y + length),
                      fill=TEAL if mark == 0 else "#8DB0A8")


@lru_cache
def packshot(sku):
    with Image.open(HERE / "src" / "cut" / (sku + ".png")) as source:
        alpha = source.getchannel("A")
        bounds = alpha.getbbox()
        opaque = alpha.point(lambda value: 255 if value >= 248 else 0).getbbox()
        if not bounds or not opaque or alpha.getextrema() != (0, 255):
            raise ValueError(f"Expected a transparent packshot for {sku}")
        return source.crop(bounds), tuple(value - bounds[i % 2] for i, value in enumerate(opaque))


def pack(image, sku, x, bottom, height=None, *, width=None):
    bottom += shift
    sprite, (left, top, right, base) = packshot(sku)
    scale = width / (right - left) if width is not None else height / (base - top)
    rendered = sprite.resize((round(sprite.width * scale), round(sprite.height * scale)), LANCZOS)
    image.paste(rendered, (round(x - (left + right) * scale / 2), round(bottom - base * scale)), rendered)


def skincare(crop, size):
    width, height = size
    image = studio(size, PORCELAIN, MIST, (width // 2, height // 3))
    if crop == "desktop":
        glass(image, (56, 157, 256, 551), "#DFEDE8", "#C9DFD7", round_top=True)
        glass(image, (1662, 170, 1850, 550), "#E6F0ED", "#C8DFD7", round_top=True)
    elif crop == "tablet":
        glass(image, (25, 233, 146, 524), "#E0EDE8", "#CCDFD8", round_top=True)
        glass(image, (1128, 224, 1256, 523), "#E2EEE9", "#CCDCD6", round_top=True)

    stands, positions = SKINCARE[crop]
    for stand in stands:
        platform(image, *stand, ticks=True)
    for sku, position in zip(SKINCARE_SKUS, positions, strict=True):
        pack(image, sku, *position)
    return image


def supplements(crop, size):
    width, height = size
    x = width // 2
    image = studio(size, "#E2EDE8", "#D8E7E0", (x - 120, height // 3))
    panel = {
        "desktop": (-256, 90, 256, 581),
        "tablet": (-247, 77, 247, 564),
        "mobile": (-333, 470, 333, 1016),
    }[crop]
    left, top, right, bottom = panel
    glass(image, (x + left, top, x + right, bottom), "#F4F8F4", "#D6E6DF")
    base, riser, positions = SUPPLEMENTS[crop]
    platform(image, *base, ticks=True)
    platform(image, *riser)
    for sku, position in zip(SUPPLEMENT_SKUS, positions, strict=True):
        pack(image, sku, *position)
    return image


def coldchain(crop, size):
    width, height = size
    image = studio(size, "#DEEBEF", "#D0E3E5", (width // 3, height // 4))
    light_band(image, [(width // 4, 0), (width * 2 // 5, 0),
                       (width, height * 3 // 4), (width, height)], 80)
    if crop == "mobile":
        glass(image, (101, 174, 799, 853), "#F1F8F9", "#C6DDE2")
    else:
        x = COLDCHAIN[crop][2][0]
        glass(image, (x - 282, 57, x + 282, 569), "#F2F8F8", "#CCDFE4")
    base, riser, large, small, dropper = COLDCHAIN[crop]
    platform(image, *base, cool=True, ticks=True)
    platform(image, *riser, cool=True)
    pack(image, COLDCHAIN_SKUS[0], *large[:2], width=large[2])
    pack(image, COLDCHAIN_SKUS[1], *small[:2], width=small[2])
    pack(image, COLDCHAIN_SKUS[2], *dropper)
    return image


def main():
    skus = SKINCARE_SKUS + SUPPLEMENT_SKUS + COLDCHAIN_SKUS
    subprocess.run(["node", "render.mjs", "--transparent", ",".join(skus)], cwd=HERE.parent, check=True)
    global shift
    for scene in (skincare, supplements, coldchain):
        renders = {}
        for crop in ("desktop", "mobile"):
            shift = Y_SHIFT[crop]
            renders[crop] = scene(crop, SIZES[crop])
        shift = 0
        renders["tablet"] = renders["desktop"].resize(SIZES["tablet"], LANCZOS)
        for crop, size in SIZES.items():
            output = HERE / f"{scene.__name__}-{crop}.webp"
            renders[crop].save(output, "WEBP", quality=90, method=6)
            print(f"{output.name}  {size[0]} × {size[1]}  {output.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
