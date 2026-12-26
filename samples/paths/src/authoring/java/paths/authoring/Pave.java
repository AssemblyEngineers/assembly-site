package paths.authoring;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.util.List;
import org.assemblyengine.authoring.api.*;
import org.assemblyengine.extension.api.*;
import org.assemblyengine.extension.api.space.*;

final class Pave implements Solver {
  private static final Name PATH = new Name("path");
  private static final Name AT = new Name("at");
  private static final Name SOLVED = new Name("solved");

  @Override
  public Outcome solve(Problem problem, Job job) {
    Element path = problem.element();

    // Where two paths cross, the one whose name comes first paves the crossing.
    List<Box> taken = problem.peers(PATH).stream()
        .filter(other -> other.name().text().compareTo(path.name().text()) < 0)
        .map(other -> other.box(AT))
        .toList();

    Box box = path.box(AT);
    ByteArrayOutputStream data = new ByteArrayOutputStream();
    ByteBuffer digest = path.digest();
    while (digest.hasRemaining()) data.write(digest.get());
    for (long z = box.min().z(); z <= box.max().z(); z++) {
      for (long x = box.min().x(); x <= box.max().x(); x++) {
        Position block = new Position(x, box.min().y(), z);
        data.write(taken.stream().anyMatch(other -> contains(other, block)) ? 0 : 1);
      }
    }
    return new Solution(
        SOLVED, ByteBuffer.wrap(data.toByteArray()), "Paves " + path.name().text() + ".", List.of());
  }

  private static boolean contains(Box box, Position cell) {
    return box.min().x() <= cell.x() && cell.x() <= box.max().x()
        && box.min().y() <= cell.y() && cell.y() <= box.max().y()
        && box.min().z() <= cell.z() && cell.z() <= box.max().z();
  }
}
