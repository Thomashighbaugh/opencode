---
title: "Readjust the functionality of the todo plugin such as it enables the todo drop …"
status: "done"
created: "2026-12-22T21:47:33.207Z"
completed: "2026-12-22T23:12:03.700Z"
id: "mxz8ipjr-tfyb8"
---

Readjust the functionality of the todo plugin such as it enables the todo drop directory in the provided link (but adjusted so the directory is in .opencode/todo/ instead) and the todo items in it, using yaml syntax, are dynamically read at the time the plugin is opened (mechanically read, no need for inference, list them with either title or if its not present description yaml metadata in the readme and provide a template file for the user) and todo items created via the plugin in the opencode interface are saved as markdown files using the yaml syntax as well. All of which should be easily achieved via mechanical means and require no inference to use the plugin. The source idea that you are adjusting to fit this comes from: https://github.com/yzhao062/agent-style/tree/main/todo
