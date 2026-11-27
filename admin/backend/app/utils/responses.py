from flask import jsonify


def ok(data=None, status=200, meta=None):
    body = {"data": data}
    if meta is not None:
        body["meta"] = meta
    return jsonify(body), status


def created(data=None):
    return ok(data, 201)


def iso(dt):
    return dt.isoformat() if dt else None
