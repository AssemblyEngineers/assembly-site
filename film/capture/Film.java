package org.assemblyengine.studio.capture;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Component;
import java.awt.Container;
import java.awt.Dimension;
import java.awt.EventQueue;
import java.awt.Point;
import java.awt.RenderingHints;
import java.awt.event.InputEvent;
import java.awt.event.MouseEvent;
import java.awt.geom.Path2D;
import java.awt.image.BufferedImage;
import java.awt.image.DataBufferInt;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import javax.swing.JFrame;
import javax.swing.SwingUtilities;
import org.assemblyengine.studio.demo.DemoSite;
import org.assemblyengine.studio.lsp.WorldServeFixture;
import org.assemblyengine.studio.theme.StudioTheme;
import org.assemblyengine.studio.view3d.Camera;
import org.assemblyengine.studio.view3d.PreviewReadiness;
import org.assemblyengine.studio.view3d.View3dPane;
import org.assemblyengine.studio.workspace.WorkspaceFrame;
import org.assemblyengine.studio.workspace.WorkspaceParts;
import org.assemblyengine.studio.workspace.command.AssetArchiveStore;

/** Films the running workspace a frame at a time: input, wait for the 3D view, paint, next. */
final class Film implements AutoCloseable {
  static final Dimension SIZE =
      new Dimension(Integer.getInteger("film.width", 1360), Integer.getInteger("film.height", 765));
  static final double SCALE = 2;
  static final int FPS = 30;

  final Walk walk;
  final CaptureStage stage;
  final Path out;
  private Process encoder;
  private OutputStream sink;
  private int frames;
  private double cursorX = SIZE.width * .62, cursorY = SIZE.height * .9;
  private boolean cursorShown = true;
  private Component over;
  private boolean held;

  private Film(Walk walk, CaptureStage stage, Path out) {
    this.walk = walk;
    this.stage = stage;
    this.out = out;
  }

  static void run(Walkthroughs walks, WalkFocus focus) throws Exception {
    var name = System.getProperty("film.name");
    var out = Files.createDirectories(Path.of(System.getProperty("film.out")));
    var preferences = walks.preferences();
    var site = walks.copy(Path.of(System.getProperty("film.site")), System.getProperty("film.title", "cherry-shore"));
    preferences.setEnginePath(Path.of(System.getProperty("film.engine")));
    preferences.setSiteTrust(site, true);
    if (Files.isRegularFile(site.resolve("world.lock"))) {
      var consent = Files.createDirectories(preferences.directory().resolve("extension-consent"));
      var digest = Pattern.compile("sha256:([0-9a-f]{64})").matcher(Files.readString(site.resolve("world.lock")));
      while (digest.find()) Files.writeString(consent.resolve(digest.group(1) + ".decision"), "allowed\n");
    }
    var world =
        DemoSite.openWorld(
            WorldServeFixture.scope(Path.of(System.getProperty("film.engine")), site).inspection());
    AssetArchiveStore.forSite(preferences, world.root(), world.name())
        .save(Path.of(System.getProperty("film.assets")));
    JFrame frame =
        CaptureStage.ask(
            () ->
                new WorkspaceFrame(
                    world, path -> {}, StudioTheme::switchTo, null, null, preferences));
    var stage = walks.workspace(frame);
    var walk = new Walk(out.resolve(name + "-log"), focus, stage);
    try (var film = new Film(walk, stage, out)) {
      Scenes.play(name, film);
    } finally {
      Walkthroughs.close(frame);
    }
  }

  View3dPane view() {
    return WorkspaceParts.preview(stage.workspace());
  }

  void ready() throws Exception {
    stage.await(
        "the 3D view",
        () -> {
          var v = view();
          return v == null || !v.isShowing() || v.comparisonShowing() || PreviewReadiness.current(v);
        });
  }

  /** Waits until the whole world is drawn. */
  void loaded() throws Exception {
    long end = System.nanoTime() + 60_000_000_000L;
    int quiet = 0;
    while (quiet < 12) {
      if (System.nanoTime() > end) throw new IllegalStateException("The world is still loading.");
      Thread.sleep(150);
      boolean busy =
          CaptureStage.ask(
              () ->
                  CaptureStage.mentions(stage.frame(), "Loading the")
                      || CaptureStage.mentions(stage.frame(), "Reading the"));
      quiet = busy ? 0 : quiet + 1;
    }
    ready();
  }

  void still(String name) throws Exception {
    CaptureStage.settle();
    ready();
    ImageIO.write(paint(), "png", out.resolve(name + ".png").toFile());
    System.out.println("still " + name);
  }

  private BufferedImage paint() throws Exception {
    return CaptureStage.ask(
        () -> {
          var image = stage.paintAt(SCALE);
          if (cursorShown) drawCursor(image);
          return image;
        });
  }

  private boolean square;
  private double aimX, glideX, frameX;

  /** Films a square as tall as the window, its left edge at x. */
  void square(double x) {
    square = true;
    aimX = glideX = frameX = x;
  }

  /** Slides the square until its left edge is at x, over the frames that follow. */
  void aim(double x) {
    aimX = x;
  }

  void roll(String name) throws Exception {
    int h = (int) (SIZE.height * SCALE), w = square ? h : (int) (SIZE.width * SCALE);
    encoder =
        new ProcessBuilder(
                System.getProperty("film.ffmpeg", "ffmpeg"), "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgra",
                "-s", w + "x" + h, "-r", "" + FPS, "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "8",
                "-pix_fmt", "yuv444p", out.resolve(name + "-master.mp4").toString())
            .inheritIO()
            .redirectInput(ProcessBuilder.Redirect.PIPE)
            .start();
    sink = encoder.getOutputStream();
    frames = 0;
  }

  void frame() throws Exception {
    if (sink == null) return;
    CaptureStage.settle();
    ready();
    var image = paint();
    if (square) {
      glideX += (aimX - glideX) * .15;
      frameX += (glideX - frameX) * .15;
      int side = image.getHeight();
      var part = new java.awt.image.BufferedImage(side, side, java.awt.image.BufferedImage.TYPE_INT_RGB);
      part.getGraphics().drawImage(image, -(int) Math.round(frameX * SCALE), 0, null);
      image = part;
    }
    int[] pixels = ((DataBufferInt) image.getRaster().getDataBuffer()).getData();
    var bytes = java.nio.ByteBuffer.allocate(pixels.length * 4).order(java.nio.ByteOrder.LITTLE_ENDIAN);
    bytes.asIntBuffer().put(pixels);
    sink.write(bytes.array());
    frames++;
  }

  void cut() throws Exception {
    sink.close();
    encoder.waitFor();
    System.out.println("filmed " + frames + " frames");
  }

  void hold(double seconds) throws Exception {
    for (int i = 0; i < seconds * FPS; i++) frame();
  }

  static double ease(double t) {
    return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  void place(double x, double y) {
    cursorX = x;
    cursorY = y;
  }

  void cursor(boolean shown) {
    cursorShown = shown;
  }

  Point at(Component target, double fx, double fy) throws Exception {
    return CaptureStage.ask(
        () ->
            SwingUtilities.convertPoint(
                target,
                (int) (target.getWidth() * fx),
                (int) (target.getHeight() * fy),
                stage.frame().getRootPane()));
  }

  /** Moves the pointer along a slight arc, telling the component under it as it goes. */
  void move(Point to, double seconds) throws Exception {
    double x0 = cursorX, y0 = cursorY;
    int n = Math.max(1, (int) (seconds * FPS));
    double bend = Math.min(40, Math.hypot(to.x - x0, to.y - y0) * .08);
    for (int i = 1; i <= n; i++) {
      double t = ease(i / (double) n), arc = Math.sin(Math.PI * t) * bend;
      cursorX = x0 + (to.x - x0) * t;
      cursorY = y0 + (to.y - y0) * t - arc;
      point();
      frame();
    }
  }

  private void point() throws Exception {
    CaptureStage.ask(
        () -> {
          var root = stage.frame().getRootPane();
          var next = held ? over : listener(root, (int) cursorX, (int) cursorY);
          if (next != over) {
            if (over != null) send(over, MouseEvent.MOUSE_EXITED, 0, MouseEvent.NOBUTTON);
            if (next != null) send(next, MouseEvent.MOUSE_ENTERED, 0, MouseEvent.NOBUTTON);
            over = next;
          }
          if (over != null)
            if (held) send(over, MouseEvent.MOUSE_DRAGGED, InputEvent.BUTTON1_DOWN_MASK, MouseEvent.NOBUTTON);
            else send(over, MouseEvent.MOUSE_MOVED, 0, MouseEvent.NOBUTTON);
          return null;
        });
  }

  private static Component listener(Container root, int x, int y) {
    var found = SwingUtilities.getDeepestComponentAt(root, x, y);
    for (var c = found; c != null; c = c.getParent())
      if (c.getMouseListeners().length > 0 || c.getMouseMotionListeners().length > 0) return c;
    return found;
  }

  private void send(Component to, int id, int modifiers, int button) {
    var p = SwingUtilities.convertPoint(stage.frame().getRootPane(), (int) cursorX, (int) cursorY, to);
    to.dispatchEvent(
        new MouseEvent(to, id, System.currentTimeMillis(), modifiers, p.x, p.y, button == 0 ? 0 : 1, false, button));
  }

  void press() throws Exception {
    point();
    EventQueue.invokeLater(
        () -> {
          walk.focusNow(over);
          send(over, MouseEvent.MOUSE_PRESSED, InputEvent.BUTTON1_DOWN_MASK, MouseEvent.BUTTON1);
        });
    CaptureStage.settle();
    held = true;
  }

  void release(boolean click) throws Exception {
    held = false;
    EventQueue.invokeLater(
        () -> {
          send(over, MouseEvent.MOUSE_RELEASED, InputEvent.BUTTON1_DOWN_MASK, MouseEvent.BUTTON1);
          if (click) send(over, MouseEvent.MOUSE_CLICKED, InputEvent.BUTTON1_DOWN_MASK, MouseEvent.BUTTON1);
        });
    CaptureStage.settle();
  }

  void doubleClick() throws Exception {
    click();
    hold(.08);
    EventQueue.invokeLater(
        () -> {
          for (int id : new int[] {MouseEvent.MOUSE_PRESSED, MouseEvent.MOUSE_RELEASED, MouseEvent.MOUSE_CLICKED}) {
            var p = SwingUtilities.convertPoint(stage.frame().getRootPane(), (int) cursorX, (int) cursorY, over);
            over.dispatchEvent(
                new MouseEvent(over, id, System.currentTimeMillis(), InputEvent.BUTTON1_DOWN_MASK, p.x, p.y, 2, false, MouseEvent.BUTTON1));
          }
        });
    CaptureStage.settle();
  }

  void click() throws Exception {
    press();
    if (sink != null) hold(.07);
    release(true);
  }

  void type(String text, double perSecond) throws Exception {
    double due = 0;
    for (char c : text.toCharArray()) {
      if (c == '\n') walk.key("ENTER");
      else walk.type(String.valueOf(c));
      due += FPS / perSecond;
      while (due >= 1) {
        frame();
        due--;
      }
    }
  }

  void camera(Camera to) throws Exception {
    CaptureStage.ask(
        () -> {
          view().setCameraForFilm(to);
          return null;
        });
  }

  /** Where a point of the world shows, in window coordinates. */
  Point project(double x, double y, double z) throws Exception {
    return CaptureStage.ask(
        () -> {
          var pane = canvas();
          var c = view().camera();
          double dx = x - c.x(), dy = y - c.y(), dz = z - c.z();
          double sy = Math.sin(c.yaw()), cy = Math.cos(c.yaw()), sp = Math.sin(c.pitch()), cp = Math.cos(c.pitch());
          double horizontal = dx * sy - dz * cy;
          double deep = c.distance() - horizontal * cp - dy * sp;
          double half = pane.getHeight() / 2.0, k = half / (deep * Math.tan(Math.toRadians(30)));
          double right = -(dx * cy + dz * sy), up = dy * cp - horizontal * sp;
          return SwingUtilities.convertPoint(
              pane, (int) Math.round(pane.getWidth() / 2.0 + right * k), (int) Math.round(half - up * k),
              stage.frame().getRootPane());
        });
  }

  Component canvas() {
    var found = new Component[1];
    each(view(), c -> {
      if (c.isShowing() && c.getClass().getSimpleName().contains("Canvas") && (found[0] == null || area(c) > area(found[0]))) found[0] = c;
    });
    return found[0] == null ? view() : found[0];
  }

  private static int area(Component c) {
    return c.getWidth() * c.getHeight();
  }

  static void each(Component c, java.util.function.Consumer<Component> visit) {
    visit.accept(c);
    if (c instanceof Container box) for (var child : box.getComponents()) each(child, visit);
  }

  static Camera cam(double x, double y, double z, double yaw, double pitch, double distance) {
    return new Camera(x, y, z, Math.toRadians(yaw), Math.toRadians(pitch), distance);
  }

  static Camera between(Camera a, Camera b, double t) {
    return new Camera(
        a.x() + (b.x() - a.x()) * t,
        a.y() + (b.y() - a.y()) * t,
        a.z() + (b.z() - a.z()) * t,
        a.yaw() + (b.yaw() - a.yaw()) * t,
        a.pitch() + (b.pitch() - a.pitch()) * t,
        a.distance() * Math.pow(b.distance() / a.distance(), t));
  }

  void glide(Camera to, double seconds) throws Exception {
    var from = CaptureStage.ask(() -> view().camera());
    int n = (int) (seconds * FPS);
    for (int i = 1; i <= n; i++) {
      camera(between(from, to, ease(i / (double) n)));
      frame();
    }
  }

  /** Orbits as a drag over the view would, the pointer travelling with the turn. */
  void drag(Camera to, double seconds, double across, double down) throws Exception {
    var from = CaptureStage.ask(() -> view().camera());
    double x0 = cursorX, y0 = cursorY;
    int n = (int) (seconds * FPS);
    for (int i = 1; i <= n; i++) {
      double t = ease(i / (double) n);
      camera(between(from, to, t));
      cursorX = x0 + across * t;
      cursorY = y0 + down * t;
      frame();
    }
  }

  /** Waits, with the film stopped, until the picture near a point of the view changes and settles. */
  void changed(Point about, Body change) throws Exception {
    long before = patch(about);
    change.run();
    long end = System.nanoTime() + 60_000_000_000L;
    while (patch(about) == before) {
      if (System.nanoTime() > end) throw new IllegalStateException("Nothing changed at " + about);
      Thread.sleep(150);
    }
    for (long last = 0, now; (now = patch(about)) != last; last = now) Thread.sleep(700);
  }

  interface Body {
    void run() throws Exception;
  }

  private long patch(Point about) throws Exception {
    CaptureStage.settle();
    ready();
    var image = CaptureStage.ask(() -> stage.paintAt(1));
    long sum = 7;
    for (int y = Math.max(0, about.y - 14); y < Math.min(SIZE.height, about.y + 14); y++)
      for (int x = Math.max(0, about.x - 14); x < Math.min(SIZE.width, about.x + 14); x++)
        sum = sum * 31 + image.getRGB(x, y);
    return sum;
  }

  /** Waits, with the film stopped, for something Studio is working on. */
  void until(String what, java.util.concurrent.Callable<Boolean> ready) throws Exception {
    long end = System.nanoTime() + 90_000_000_000L;
    while (!ready.call()) {
      if (System.nanoTime() > end) throw new IllegalStateException("Timed out waiting for " + what);
      Thread.sleep(200);
    }
  }

  private void drawCursor(BufferedImage image) {
    var g = image.createGraphics();
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
    g.scale(SCALE, SCALE);
    g.translate(cursorX, cursorY);
    g.scale(1.15, 1.15);
    var p = new Path2D.Double();
    double[][] c = {{0, 0}, {0, 16.5}, {3.9, 12.9}, {6.4, 18.7}, {9, 17.6}, {6.5, 11.9}, {11.8, 11.9}};
    p.moveTo(c[0][0], c[0][1]);
    for (int i = 1; i < c.length; i++) p.lineTo(c[i][0], c[i][1]);
    p.closePath();
    g.setColor(Color.WHITE);
    g.setStroke(new BasicStroke(2.4f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
    g.draw(p);
    g.setColor(new Color(0x111111));
    g.fill(p);
    g.dispose();
  }

  @Override
  public void close() throws Exception {
    if (sink != null && encoder.isAlive()) cut();
  }
}
