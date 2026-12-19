"""Writes the example documents and their catalogue into example/.

The documents are fictional. Each place's rect is measured from the text as drawn, on the page as displayed
(page 3 of the annual report is turned a quarter clockwise, so its rects are measured on the turned page).
Run with: python scripts/make-example.py (needs reportlab and pypdf).
"""

import json
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import getAscentDescent, stringWidth
from reportlab.pdfgen import canvas

root = Path(__file__).resolve().parent.parent / "example"
root.mkdir(exist_ok=True)
page_width, page_height = A4


def text_box(x, baseline, text, font, size):
    """Box of a drawn line, top-left origin on the unturned page: [x, y, width, height]."""
    ascent, descent = getAscentDescent(font, size)
    return [x, page_height - baseline - ascent, stringWidth(text, font, size), ascent - descent]


def turned_quarter(box):
    """The same box on the page turned a quarter clockwise, which is page_height wide and page_width high."""
    x, y, width, height = box
    return [page_height - (y + height), x, height, width]


def rounded(box):
    return [round(value, 2) for value in box]


def write_lines(pdf, lines):
    places = []
    for line in lines:
        font, size, x, baseline, text = line["font"], line["size"], line["x"], line["baseline"], line["text"]
        pdf.setFont(font, size)
        pdf.drawString(x, baseline, text)
        if "id" in line:
            places.append({"id": line["id"], "text": text, "box": text_box(x, baseline, text, font, size), "label": line.get("label"), "group": line.get("group")})
    return places


def body(x, baseline, text, **place):
    return {"font": "Helvetica", "size": 11, "x": x, "baseline": baseline, "text": text, **place}


def heading(baseline, text, size=20):
    return {"font": "Helvetica-Bold", "size": size, "x": 72, "baseline": baseline, "text": text}


report_pages = [
    [
        heading(770, "Example Ltd", 26),
        heading(738, "Annual report 2025", 16),
        body(72, 690, "This report describes the year of a fictional company, written to show a PDF viewer at work."),
        body(72, 660, "Summary", font="Helvetica-Bold"),
        body(72, 640, "Total revenue 4.2 million", id="revenue-total", label="Revenue, 2025", group="Finance/Results"),
        body(72, 622, "Operating costs 3.6 million", id="costs-total", label="Costs, 2025", group="Finance/Results"),
        body(72, 604, "Net result 0.6 million", id="net-result", label="Net result", group="Finance"),
        body(72, 560, "The figures are in euro and unaudited."),
    ],
    [
        heading(770, "Staff by site"),
        body(72, 730, "Site", font="Helvetica-Bold"),
        body(300, 730, "People", font="Helvetica-Bold"),
        body(72, 710, "North site"),
        body(300, 710, "41", id="staff-north", label="Staff, north site", group="Staff"),
        body(72, 692, "South site"),
        body(300, 692, "77", id="staff-south", label="Staff, south site", group="Staff"),
        body(72, 640, "Every site keeps its own records of training hours, which", id="training-records", label="Training records", group="Staff"),
        body(72, 626, "the head office collects at the end of each quarter.", id="training-records"),
    ],
    [
        heading(770, "Outlook"),
        body(72, 730, "Planned openings in 2026: 2", id="openings-2026", label="Openings planned"),
        body(72, 712, "This page is turned a quarter, as scanned landscape pages often are."),
    ],
]

notes_pages = [
    [
        heading(770, "Field notes"),
        body(72, 730, "Morning, clear sky."),
        body(72, 712, "Water temperature 14.5 degrees", id="water-temperature", label="Water temperature"),
        body(72, 694, "Wind from the west, light.", id="wind"),
    ],
]


def write_document(file_id, name, pages, turned_pages=()):
    """Draws the pages and returns their places; lines sharing an id become one place with a box for each line."""
    file = root / name
    pdf = canvas.Canvas(str(file), pagesize=A4)
    pdf.setTitle(name)
    places = {}
    for number, lines in enumerate(pages, start=1):
        for line in lines:
            line.setdefault("font", "Helvetica")
        for place in write_lines(pdf, lines):
            box = turned_quarter(place["box"]) if number in turned_pages else place["box"]
            entry = places.setdefault(place["id"], {"id": place["id"], "file": file_id, "boxes": [], "quote": [], "label": place["label"], "group": place["group"]})
            entry["boxes"].append({"page": number, "rect": rounded(box)})
            entry["quote"].append(place["text"])
        pdf.showPage()
    pdf.save()
    if turned_pages:
        reader = PdfReader(str(file))
        writer = PdfWriter()
        for number, page in enumerate(reader.pages, start=1):
            if number in turned_pages:
                page.rotate(90)
            writer.add_page(page)
        with open(file, "wb") as output:
            writer.write(output)
    result = []
    for entry in places.values():
        place = {"id": entry["id"], "file": file_id}
        if len(entry["boxes"]) == 1:
            place.update(entry["boxes"][0])
        else:
            place["boxes"] = entry["boxes"]
        place["quote"] = " ".join(entry["quote"])
        if entry["label"]:
            place["label"] = entry["label"]
        if entry["group"]:
            place["group"] = entry["group"]
        result.append(place)
    return result


report_places = write_document("annual-report-2025", "annual-report-2025.pdf", report_pages, turned_pages={3})
notes_places = write_document("field-notes", "field-notes.pdf", notes_pages)
report_places[0]["reviewed"] = True

# What the viewer shows at the bottom of the sidebar for a place in focus: a name for each entry, and its text in Markdown.
place_details = {
    "revenue-total": {
        "Source": "Income statement, page 1 of the [annual report](https://example.org/reports/2025).",
        "Note": "Revenue counts **every site**, the two opened in 2025 included:\n\n- North: 2.5 million\n- South: 1.7 million",
    },
    "net-result": {"Comment": "Revenue less operating costs: `4.2 - 3.6 = 0.6` million."},
    "water-temperature": {
        "Measured": "At 09:00, one metre below the surface.",
        "Caution": "> Readings from the old probe run *half a degree* high.",
    },
}
for place in report_places + notes_places:
    if place["id"] in place_details:
        place["details"] = place_details[place["id"]]

catalogue = {
    "files": [
        {"id": "annual-report-2025", "path": "annual-report-2025.pdf", "title": "Example Ltd, annual report 2025", "publisher": "Example Ltd"},
        {"id": "field-notes", "path": "field-notes.pdf", "title": "Field notes"},
    ],
    "places": report_places + notes_places,
    "views": [
        {
            "id": "topics",
            "title": "Topics",
            "tree": [
                {
                    "name": "Finance",
                    "children": [{"name": "Results", "places": ["revenue-total", "costs-total"]}],
                    "places": ["net-result"],
                },
                {"name": "Staff", "places": ["staff-north", "staff-south", "training-records"]},
                {"name": "Outdoors", "children": [{"name": "Weather", "places": ["water-temperature", "wind"]}]},
                {"name": "Plans", "places": ["openings-2026"]},
            ],
        }
    ],
}
(root / "catalogue.json").write_text(json.dumps(catalogue, indent="\t") + "\n")
print(json.dumps(catalogue, indent=1)[:600])
