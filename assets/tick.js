/* a steady beat for the camera window: a page's own timers slow down when another window covers it, a worker's do not */
setInterval(() => postMessage(0), 160);
