"""Emit PDF structure in tree order without identifiers or document metadata."""
import json
import sys
from pypdf import PdfReader
from pypdf.generic import ArrayObject, ContentStream, DictionaryObject, IndirectObject, TextStringObject
from pypdf.generic._font import Font

reader = PdfReader(sys.argv[1])

def obj(x):
    return x.get_object() if hasattr(x, "get_object") else x

def refkey(x):
    r = x if isinstance(x, IndirectObject) else getattr(x, "indirect_reference", None)
    return (r.idnum, r.generation) if r is not None else None

def natural(value):
    v = obj(value)
    if isinstance(v, DictionaryObject):
        return {str(k): natural(x) for k, x in v.items()
                if str(k) not in {"/ID", "/Author", "/Metadata", "/P", "/Pg", "/Ref"}}
    if isinstance(v, ArrayObject):
        return [natural(x) for x in v]
    if isinstance(v, bytes):
        return v.decode("utf-8", "replace")
    if isinstance(v, (int, float, str, bool)) or v is None:
        return v
    return str(v)

def encode(v):
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"), default=str)

def pdf_text(o, font):
    raw = o.get_original_bytes() if isinstance(o, TextStringObject) else o
    if isinstance(raw, bytes):
        if font is None:
            return raw.decode("cp1252", "replace")
        enc, cmap = font.encoding, font.character_map or {}
        if isinstance(enc, dict):
            codes = "".join(enc.get(c, chr(c)) for c in raw)
        else:
            codes = raw.decode("utf-16-be" if "utf-16" in str(enc) or "charmap" not in str(enc) and font.sub_type == "Type0" else "latin-1" if str(enc) == "charmap" else enc, "replace")
        return "".join(cmap.get(c, c) for c in codes)
    return str(o)

marked = {}
artifacts = []
unmarked = {}
pages = {}

def parse(stream, scope, resources, stack, active):
    if stream is None or scope in active:
        return
    active = active | {scope}
    stack = list(stack)
    resources = obj(resources) or {}
    props, forms = obj(resources.get("/Properties")) or {}, obj(resources.get("/XObject")) or {}
    fonts = obj(resources.get("/Font")) or {}
    font_cache = {}
    font = None
    font_stack = []

    def add(kind, value):
        for area in stack:
            if area is not None:
                area.append((kind, value))
        if not any(a is not None for a in stack):
            unmarked.setdefault(scope, []).append((kind,value))

    for operands, operator in ContentStream(stream, reader).operations:
        if operator in (b"BDC", b"BMC"):
            prop = obj(operands[1]) if operator == b"BDC" else {}
            if not isinstance(prop, DictionaryObject):
                prop = obj(props.get(str(prop))) or {}
            area = None
            if str(operands[0]) == "/Artifact":
                area = []
                artifacts.append(({k: natural(prop[k]) for k in ("/Type","/Subtype","/BBox","/Attached") if k in prop}, area))
            elif "/MCID" in prop:
                area = marked.setdefault((scope, int(prop["/MCID"])), [])
            stack.append(area)
        elif operator == b"EMC":
            if stack:
                stack.pop()
        elif operator == b"q":
            font_stack.append(font)
        elif operator == b"Q":
            if font_stack:
                font = font_stack.pop()
        elif operator == b"Tf":
            name = operands[0]
            if name not in font_cache:
                resource = obj(fonts.get(name))
                font_cache[name] = Font.from_font_resource(resource) if resource else None
            font = font_cache[name]
        elif operator in (b"Tj", b"'", b'"'):
            add("text", pdf_text(operands[-1], font))
        elif operator == b"TJ":
            add("text", "".join(pdf_text(part,font) if isinstance(part,(str,bytes))
                                else " " if float(part) <= -200 else "" for part in operands[0]))
        elif operator == b"Do":
            x = forms.get(str(operands[0]))
            target = obj(x)
            if target and target.get("/Subtype") == "/Form":
                parse(target, refkey(x), target.get("/Resources", resources), stack, active)
            elif target and target.get("/Subtype") == "/Image":
                add("object", "image")
        elif operator == b"INLINE IMAGE":
            add("object", "image")
        elif operator in (b"S", b"s", b"f", b"F", b"f*", b"B", b"B*", b"b", b"b*"):
            add("object", "drawing")

for i, page in enumerate(reader.pages, 1):
    scope = refkey(page)
    pages[scope] = i
    parse(page.get_contents(), scope, page.get("/Resources"), [], set())

def content(events):
    words = [x for kind,x in events if kind == "text" and x.strip()]
    objects = {}
    for kind,x in events:
        if kind == "object":
            objects[x] = objects.get(x, 0) + 1
    return {**({"text": " | ".join(words)} if words else {}), **({"objects": objects} if objects else {})}

root = reader.trailer["/Root"]
tree = obj(root.get("/StructTreeRoot")) or {}
roles = obj(tree.get("/RoleMap")) or {}
classes = obj(tree.get("/ClassMap")) or {}
print("Document language:", encode(natural(root.get("/Lang"))))
import re as _re
_x = obj(root.get("/Metadata")); _x = _x.get_data().decode("utf-8","replace") if _x is not None else ""
_m = _re.search(r"<dc:title>.*?<rdf:li[^>]*>(.*?)</rdf:li>", _x, _re.S)
print("Document title:", encode(_m.group(1) if _m else None))
if roles:
    print("Role map:", encode(natural(roles)))

def walk(kid, level=0, page=None):
    v = obj(kid)
    pad = "  " * level
    if isinstance(v, ArrayObject):
        for x in v:
            walk(x, level, page)
    elif isinstance(v, int):
        print(pad + "Content " + encode(content(marked.get((page, v), []))))
    elif isinstance(v, DictionaryObject):
        page = refkey(v.raw_get("/Pg")) if "/Pg" in v else page
        if v.get("/Type") == "/MCR" or "/MCID" in v:
            scope = refkey(v.raw_get("/Stm")) if "/Stm" in v else page
            print(pad + "Content " + encode(content(marked.get((scope, int(v["/MCID"])), []))))
        elif v.get("/Type") == "/OBJR":
            target = obj(v.get("/Obj")) or {}
            fields = {k: natural(target[k]) for k in ("/Subtype", "/Contents", "/Rect", "/Lang") if k in target}
            print(pad + "Object reference " + encode(fields))
        elif "/S" in v:
            fields = {k: natural(v[k]) for k in ("/Lang", "/Alt", "/ActualText", "/E", "/A") if k in v}
            if "/C" in v:
                c = obj(v["/C"])
                names = c if isinstance(c, ArrayObject) else [c]
                fields["class attributes"] = [natural(classes.get(str(x))) for x in names if isinstance(x,str)]
            print(pad + str(v["/S"]) + (f" [page {pages.get(page)}]" if level==1 else "") + (" " + encode(fields) if fields else ""))
            if "/K" in v:
                walk(v.raw_get("/K"), level + 1, page)

walk(tree.get("/K"))
artifact_counts = {}
for prop, events in artifacts:
    value = encode({**prop, **content(events)})
    artifact_counts[value] = artifact_counts.get(value, 0) + 1
for value, count in artifact_counts.items():
    print("Artifact (hidden from readers) " + value + (" ×"+str(count) if count > 1 else ""))
for scope, events in unmarked.items():
    if content(events):
        print("Unmarked " + encode(content(events)))
