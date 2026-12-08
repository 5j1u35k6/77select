#!/usr/bin/env python3
"""產生 77select 前台首頁 index.html：page.template.txt 加上肌膚小測驗 quiz.html。
改首頁版面請改 page.template.txt（或 quiz.html），再執行：python3 tools/select-store/build.py
檔案版本號（?v=）直接寫在 template 裡，改到哪個檔案就更新那個檔案的版本號。
"""
import pathlib

here = pathlib.Path(__file__).resolve().parent
root = here.parent.parent
template = (here / "page.template.txt").read_text(encoding="utf-8")
quiz = (here / "quiz.html").read_text(encoding="utf-8").rstrip("\n")
(root / "index.html").write_text(template.replace("<!--QUIZ-->", quiz), encoding="utf-8")
print("built index.html")
