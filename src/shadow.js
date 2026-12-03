/*
 * Soft Shadow — PowerPoint-style blurred shadows for the Euro-Office presentation editor.
 *
 * How it works:
 *  1. cmdInspect (runs inside the editor) renders each selected element to a PNG with the
 *     editor's own renderer. Its alpha channel is the element's exact outline.
 *  2. This panel colours that outline, blurs it on a canvas and turns it into a PNG.
 *  3. cmdApply (inside the editor) inserts the PNG as an image right behind the element and
 *     groups the two, so they move together. The shadow image's name carries its settings,
 *     so it can be found again to update or remove it.
 *
 * The editor-side commands use some editor internals that the official plugin API does not
 * expose (current selection, layer order). They are tested against Euro-Office 9.3.8.
 */
(function (window) {
	"use strict";

	var PT_MM = 25.4 / 72;          // one point in millimetres
	var SLIDE_PX_PER_MM = 6;        // resolution of the shadow image (~150 dpi)
	var MAX_SIDE_PX = 3000;

	var DEFAULTS = { color: "#000000", transparency: 60, size: 100, blur: 6, angle: 45, distance: 4 };
	var PRESETS = [
		{ title: "No shadow", none: true },
		{ title: "Offset: bottom right", s: { color: "#000000", transparency: 60, size: 100, blur: 6, angle: 45, distance: 4 } },
		{ title: "Offset: bottom", s: { color: "#000000", transparency: 60, size: 100, blur: 6, angle: 90, distance: 4 } },
		{ title: "Soft lift", s: { color: "#000000", transparency: 70, size: 100, blur: 20, angle: 90, distance: 8 } },
		{ title: "Floating", s: { color: "#000000", transparency: 75, size: 96, blur: 34, angle: 90, distance: 18 } },
		{ title: "Glow around", s: { color: "#000000", transparency: 55, size: 102, blur: 14, angle: 0, distance: 0 } },
		{ title: "Hard offset", s: { color: "#000000", transparency: 50, size: 100, blur: 0, angle: 45, distance: 4 } }
	];
	var FIELDS = ["transparency", "size", "blur", "angle", "distance"];

	var settings = clone(DEFAULTS);
	var busy = false;

	function clone(o) { return JSON.parse(JSON.stringify(o)); }
	function $(id) { return document.getElementById(id); }

	// ------------------------------------------------------------------ rendering

	/**
	 * Makes a shadow canvas from a silhouette.
	 * sil      – image/canvas whose alpha is the outline
	 * rect     – where the element sits, in "units" (mm on the slide)
	 * ppu      – output pixels per unit
	 * Returns the canvas plus the shadow's own rect in units.
	 */
	function renderShadow(sil, rect, s, ppu) {
		var blur = s.blur * PT_MM, dist = s.distance * PT_MM, ang = s.angle * Math.PI / 180;
		var sigma = blur / 2;
		var k = s.size / 100;
		var sw = rect.w * k, sh = rect.h * k;
		var cx = rect.x + rect.w / 2 + dist * Math.cos(ang);
		var cy = rect.y + rect.h / 2 + dist * Math.sin(ang);
		var margin = sigma * 3 + 0.5;
		var out = { x: cx - sw / 2 - margin, y: cy - sh / 2 - margin, w: sw + 2 * margin, h: sh + 2 * margin };

		var px = Math.min(ppu, MAX_SIDE_PX / Math.max(out.w, out.h));
		var cv = document.createElement("canvas");
		cv.width = Math.max(1, Math.ceil(out.w * px));
		cv.height = Math.max(1, Math.ceil(out.h * px));

		// coloured silhouette, same alpha as the element
		var tint = document.createElement("canvas");
		tint.width = Math.max(1, sil.width);
		tint.height = Math.max(1, sil.height);
		var t = tint.getContext("2d");
		t.drawImage(sil, 0, 0);
		t.globalCompositeOperation = "source-in";
		t.fillStyle = s.color;
		t.fillRect(0, 0, tint.width, tint.height);

		var ctx = cv.getContext("2d");
		ctx.imageSmoothingQuality = "high";
		if (sigma > 0) ctx.filter = "blur(" + (sigma * px).toFixed(2) + "px)";
		ctx.globalAlpha = 1 - s.transparency / 100;
		ctx.drawImage(tint, margin * px, margin * px, sw * px, sh * px);
		return { canvas: cv, x: out.x, y: out.y, w: out.w, h: out.h };
	}

	// A sample "picture" for the preview and the preset buttons.
	function sampleCard(wPx, hPx) {
		var c = document.createElement("canvas");
		c.width = wPx; c.height = hPx;
		var g = c.getContext("2d");
		var grad = g.createLinearGradient(0, 0, wPx, hPx);
		grad.addColorStop(0, "#7fb3d5"); grad.addColorStop(1, "#2e6f9e");
		g.fillStyle = grad; g.fillRect(0, 0, wPx, hPx);
		g.fillStyle = "rgba(255,255,255,.85)";
		g.beginPath(); g.arc(wPx * .25, hPx * .32, Math.min(wPx, hPx) * .11, 0, Math.PI * 2); g.fill();
		g.fillStyle = "#1f4e6e";
		g.beginPath(); g.moveTo(0, hPx); g.lineTo(wPx * .42, hPx * .45); g.lineTo(wPx * .7, hPx * .78);
		g.lineTo(wPx * .82, hPx * .6); g.lineTo(wPx, hPx * .85); g.lineTo(wPx, hPx); g.closePath(); g.fill();
		return c;
	}

	// Draws a sample card with the shadow into a canvas; cardMm is the card's size in mm.
	function drawSample(canvas, s, cardMm) {
		var dpr = window.devicePixelRatio || 1;
		var cssW = canvas.clientWidth || canvas.width, cssH = canvas.clientHeight || canvas.height;
		canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
		var ctx = canvas.getContext("2d");
		ctx.clearRect(0, 0, canvas.width, canvas.height);

		// card takes about half the box, whichever side is tighter
		var ppm = Math.min((canvas.width * 0.5) / cardMm, (canvas.height * 0.55) / (cardMm * 0.62));
		var rect = { w: cardMm, h: cardMm * 0.62 };
		rect.x = (canvas.width / ppm - rect.w) / 2;
		rect.y = (canvas.height / ppm - rect.h) / 2;
		var card = sampleCard(Math.round(rect.w * ppm), Math.round(rect.h * ppm));
		if (s) {
			var sh = renderShadow(card, rect, s, ppm);
			ctx.drawImage(sh.canvas, sh.x * ppm, sh.y * ppm, sh.w * ppm, sh.h * ppm);
		}
		ctx.drawImage(card, rect.x * ppm, rect.y * ppm);
	}

	function loadImage(url) {
		return new Promise(function (resolve, reject) {
			var img = new Image();
			img.onload = function () { resolve(img); };
			img.onerror = function () { reject(new Error("could not read the element's outline")); };
			img.src = url;
		});
	}

	// ------------------------------------------------------------------ editor commands
	// These run inside the editor (sandboxed: no window/document; Asc.scope holds the input).

	function cmdInspect() {
		var PREFIX = "SoftShadow#";
		var out = { error: "", items: [] };
		var aSlide = Api.GetPresentation() && Api.GetPresentation().GetCurrentSlide();
		if (!aSlide || !aSlide.Slide) { out.error = "No slide is open."; return out; }
		var slide = aSlide.Slide;
		var sel = slide.graphicObjects ? slide.graphicObjects.getSelectedArray() : [];

		function nameOf(d) { try { return d.getObjectName() || ""; } catch (e) { return ""; } }
		function isShadow(d) { return nameOf(d).indexOf(PREFIX) === 0; }
		function shadowGroupParts(g) {
			if (!g || !g.spTree || g.spTree.length !== 2) return null;
			var a = g.spTree[0], b = g.spTree[1];
			if (isShadow(a) && !isShadow(b)) return { shadow: a, el: b };
			if (isShadow(b) && !isShadow(a)) return { shadow: b, el: a };
			return null;
		}
		// Map any selected object to the element that should cast the shadow.
		function targetOf(d) {
			var top = d;
			while (top.group) top = top.group;
			var parts = shadowGroupParts(top);
			if (parts) return parts;
			if (isShadow(top)) return null;           // a loose shadow on its own
			return { shadow: null, el: top };
		}
		function render(el) {
			var k = AscCommon.g_dKoef_mm_to_pix;
			var bc = new AscFormat.CSlideBoundsChecker();
			bc.init((210 * k) >> 0, (297 * k) >> 0, 210, 297);
			bc.transform(1, 0, 0, 1, 0, 0);
			bc.AutoCheckLineWidth = true;
			bc.CheckLineWidth(el);
			el.draw(bc, 0);
			bc.CorrectBounds2();
			var img = AscCommon.ShapeToImageConverter(el, 0);
			if (!img || !img.ImageUrl || !img.ImageNative) return null;
			return {
				png: img.ImageUrl,
				x: bc.Bounds.min_x / k, y: bc.Bounds.min_y / k,
				w: img.ImageNative.width / k, h: img.ImageNative.height / k
			};
		}

		var seen = {};
		for (var i = 0; i < sel.length; i++) {
			var t = targetOf(sel[i]);
			if (!t) continue;
			var id = t.el.Get_Id();
			if (seen[id]) continue;
			seen[id] = true;
			var item = { id: id, settings: null };
			var sh = t.shadow;
			if (!sh) {   // a shadow that could not be grouped (e.g. on a placeholder)
				var all = slide.cSld.spTree;
				for (var j = 0; j < all.length; j++)
					if (nameOf(all[j]).indexOf(PREFIX + id + "#") === 0) { sh = all[j]; break; }
			}
			if (sh) {
				try { item.settings = JSON.parse(nameOf(sh).substring((PREFIX + id + "#").length)); } catch (e) {}
			}
			if (!Asc.scope.noRender) {
				var r = render(t.el);
				if (!r) continue;
				item.png = r.png; item.x = r.x; item.y = r.y; item.w = r.w; item.h = r.h;
			}
			out.items.push(item);
		}
		if (!out.items.length) out.error = "Select one or more images or shapes on the slide first.";
		return out;
	}

	function cmdApply() {
		var PREFIX = "SoftShadow#";
		// The editor reopens the last settings tab the user clicked (e.g. Image) whenever the
		// selection changes, even over a plugin panel. Forget it so our panel stays in front.
		try { var rmc = PE.getController("RightMenu"); rmc._priorityArr.length = 0; rmc._lastVisibleSettings = undefined; } catch (e) {}
		var res = { done: 0, loose: 0, errors: [] };
		var aSlide = Api.GetPresentation().GetCurrentSlide();
		var slide = aSlide.Slide;

		function nameOf(d) { try { return d.getObjectName() || ""; } catch (e) { return ""; } }
		function apiById(id) {
			var all = aSlide.GetAllDrawings();
			for (var i = 0; i < all.length; i++) if (all[i].GetInternalId() === id) return all[i];
			return null;
		}
		// Removes this element's old shadow and, if they were grouped, the group.
		function stripOld(el) {
			var id = el.Get_Id();
			var g = el.group;
			if (g && !g.group && g.spTree.length === 2) {
				var sh = null;
				for (var i = 0; i < 2; i++) if (nameOf(g.spTree[i]).indexOf(PREFIX) === 0) sh = g.spTree[i];
				if (sh) {
					var ag = apiById(g.Get_Id());
					if (ag && ag.Ungroup) ag.Ungroup();
				}
			}
			var all = aSlide.GetAllDrawings();
			for (var j = 0; j < all.length; j++)
				if ((all[j].GetName() || "").indexOf(PREFIX + id + "#") === 0) all[j].Delete();
		}

		var items = Asc.scope.items || [];
		for (var n = 0; n < items.length; n++) {
			var it = items[n];
			var el = AscCommon.g_oTableId.Get_ById(it.id);
			if (!el) { res.errors.push("element not found"); continue; }
			stripOld(el);
			if (Asc.scope.removeOnly) { res.done++; continue; }

			var aEl = apiById(it.id);
			if (!aEl) { res.errors.push("element is not directly on the slide"); continue; }
			var img = Api.CreateImage(it.png, Math.round(it.w * 36000), Math.round(it.h * 36000));
			img.SetPosition(Math.round(it.x * 36000), Math.round(it.y * 36000));
			var pos = slide.cSld.spTree.indexOf(el);
			img.Drawing.setParent(slide);
			slide.shapeAdd(pos < 0 ? 0 : pos, img.Drawing);       // right behind the element
			img.SetName(it.name);
			var grp = aSlide.GroupDrawings([img, aEl]);
			if (!grp) res.loose++;
			else {
				// a new group goes on top; put it back on the element's original layer
				var gpos = slide.cSld.spTree.indexOf(grp.Drawing);
				if (gpos !== -1 && pos >= 0 && gpos !== pos) {
					slide.removeFromSpTreeByPos(gpos);
					slide.addToSpTreeToPos(pos, grp.Drawing);
				}
			}
			res.done++;
		}
		return res;
	}

	function cmdKeepPanel() {
		try { var rmc = PE.getController("RightMenu"); rmc._priorityArr.length = 0; rmc._lastVisibleSettings = undefined; } catch (e) {}
		return true;
	}

	// ------------------------------------------------------------------ plugin plumbing

	function call(fn, isCalc) {
		return new Promise(function (resolve) {
			window.Asc.plugin.callCommand(fn, false, isCalc, function (r) { resolve(r); });
		});
	}

	function status(text, isError) {
		var el = $("status");
		el.textContent = text;
		el.className = isError ? "error" : "";
	}

	function setBusy(b) {
		busy = b;
		document.body.style.cursor = b ? "progress" : "";
	}

	function inspect(noRender) {
		window.Asc.scope = { noRender: !!noRender };
		return call(cmdInspect, false).then(function (r) {
			if (!r) throw new Error("The editor did not answer. Is a slide open?");
			if (r.error) throw new Error(r.error);
			return r.items;
		});
	}

	// Runs one action at a time; a request made while busy runs once the current one ends,
	// so the last setting chosen always wins.
	var pending = null;
	function run(action) {
		if (busy) { pending = action; return; }
		setBusy(true);
		action().catch(function (e) {
			status(e.message || String(e), true);
		}).then(function () {
			setBusy(false);
			keepPanelVisible();
			if (pending) { var next = pending; pending = null; run(next); }
		});
	}

	// Changing the shadow changes the selection, and the editor then switches the right
	// sidebar to the element's own settings tab. Bring this panel back afterwards (the
	// editor's sidebar update arrives asynchronously, hence the second attempt).
	function keepPanelVisible() {
		[50, 400].forEach(function (ms) {
			setTimeout(function () {
				window.Asc.plugin.executeMethod("ActivateWindow", [window.Asc.plugin.guid]);
			}, ms);
		});
	}

	function apply() {
		var s = clone(settings);
		status("");
		return inspect(false).then(function (items) {
			return Promise.all(items.map(function (it) {
				return loadImage(it.png).then(function (img) {
					var sh = renderShadow(img, it, s, SLIDE_PX_PER_MM);
					return {
						id: it.id, x: sh.x, y: sh.y, w: sh.w, h: sh.h,
						png: sh.canvas.toDataURL("image/png"),
						name: "SoftShadow#" + it.id + "#" + JSON.stringify(s)
					};
				});
			}));
		}).then(function (items) {
			window.Asc.scope = { items: items };
			return call(cmdApply, true);
		}).then(function (r) {
			if (!r) throw new Error("The editor did not answer.");
			var msg = "";
			if (r.loose) msg += r.loose + " element(s) could not be grouped with the shadow (e.g. placeholders): move them together. ";
			if (r.errors.length) msg += "Skipped: " + r.errors.join(", ") + ".";
			status(msg, r.done === 0);
		});
	}

	function removeShadow() {
		return inspect(true).then(function (items) {
			var withShadow = items.filter(function (it) { return it.settings; });
			if (!withShadow.length) { status("The selection has no shadow."); return null; }
			window.Asc.scope = { items: withShadow.map(function (it) { return { id: it.id }; }), removeOnly: true };
			return call(cmdApply, true);
		}).then(function (r) {
			status("");
		});
	}

	// ------------------------------------------------------------------ UI

	function setSettings(s) {
		settings = Object.assign(clone(DEFAULTS), s);
		$("color").value = settings.color;
		FIELDS.forEach(function (f) {
			$(f).value = settings[f];
			document.querySelector('input[data-for="' + f + '"]').value = settings[f];
		});
		redraw();
	}

	function redraw() {}   // no preview any more; kept as a hook for the settings inputs

	function markActive(btn) {
		document.querySelectorAll("#presets button").forEach(function (el) { el.classList.toggle("active", el === btn); });
	}

	function buildPresets() {
		var box = $("presets");
		PRESETS.forEach(function (p) {
			var b = document.createElement("button");
			b.title = p.title;
			var c = document.createElement("canvas");
			b.appendChild(c);
			b.addEventListener("click", function () {
				markActive(b);
				if (p.none) { run(removeShadow); return; }
				setSettings(p.s);
				run(apply);
			});
			box.appendChild(b);
			// redraw whenever the thumbnail gets its real size (also on panel resize)
			new ResizeObserver(function () {
				if (!c.clientWidth || !c.clientHeight) return;
				// thumbnails only: a darker shadow so the presets are easy to tell apart
				var t = null;
				if (!p.none) { t = clone(p.s); t.transparency = Math.max(0, t.transparency - 40); }
				drawSample(c, t, 24);
				if (p.none) {      // strike-through for "No shadow"
					var g = c.getContext("2d");
					g.strokeStyle = "#d9534f"; g.lineWidth = 2 * (window.devicePixelRatio || 1);
					g.beginPath(); g.moveTo(c.width * .3, c.height * .85); g.lineTo(c.width * .7, c.height * .15); g.stroke();
				}
			}).observe(c);
		});
	}

	// Advanced settings: the preview follows every move; the shadow on the slide is
	// updated when a control is released.
	function settingsChanged() {
		markActive(null);
		run(apply);
	}

	function bindInputs() {
		var color = $("color");
		color.addEventListener("input", function () { settings.color = this.value; redraw(); });
		color.addEventListener("change", settingsChanged);
		FIELDS.forEach(function (f) {
			var range = $(f), num = document.querySelector('input[data-for="' + f + '"]');
			range.addEventListener("input", function () { settings[f] = +this.value; num.value = this.value; redraw(); });
			range.addEventListener("change", settingsChanged);
			num.addEventListener("change", function () {
				var v = Math.min(+num.max, Math.max(+num.min, +num.value || 0));
				num.value = v; range.value = v; settings[f] = v; redraw();
				settingsChanged();
			});
		});
		window.addEventListener("resize", redraw);
	}

	function applyTheme(theme) {
		if (!theme) return;
		var map = {
			"--bg": theme["background-normal"],
			"--fg": theme["text-normal"],
			"--muted": theme["text-secondary"],
			"--border": theme["border-regular-control"],
			"--btn": theme["background-toolbar"],
			"--btn-hover": theme["highlight-button-hover"],
			"--primary": theme["background-accent-button"] || theme["background-primary-dialog-button"],
			"--primary-fg": theme["text-inverse"],
			"--preview-bg": theme["background-toolbar-additional"] || theme["canvas-background"]
		};
		Object.keys(map).forEach(function (k) {
			if (map[k]) document.documentElement.style.setProperty(k, map[k]);
		});
	}

	window.Asc.plugin.init = function () {
		if (!this._ssInit) {
			this._ssInit = true;
			buildPresets();
			bindInputs();
			setSettings(DEFAULTS);
		}
		applyTheme(window.Asc.plugin.theme);
		call(cmdKeepPanel, false);
	};

	window.Asc.plugin.onThemeChanged = function (theme) {
		if (window.Asc.plugin.onThemeChangedBase) window.Asc.plugin.onThemeChangedBase(theme);
		applyTheme(theme);
	};

	window.Asc.plugin.button = function () {
		window.Asc.plugin.executeCommand("close", "");
	};
})(window);
