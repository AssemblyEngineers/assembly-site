package paths;

import java.nio.ByteBuffer;
import java.util.List;
import java.util.TreeMap;
import org.assemblyengine.extension.api.*;
import org.assemblyengine.extension.api.lowering.*;
import org.assemblyengine.extension.api.space.*;

final class Path implements Lowerer {
  static final Name AT = new Name("at");
  static final Name SOLVED = new Name("solved");
  private final Part paving;

  Path(Part paving) {
    this.paving = paving;
  }

  @Override
  public List<Form> lower(Element path) throws LoweringRefusal {
    if (!path.has(SOLVED)) throw new LoweringRefusal("missing_solution");
    ByteBuffer solved = path.dataFile(SOLVED);

    // The solver wrote the path's digest first. It differs once the path has changed.
    ByteBuffer digest = path.digest();
    while (digest.remaining() > 0) {
      if (solved.get() != digest.get()) throw new LoweringRefusal("stale_solution");
    }

    // Then comes one byte for each block of the box: 1 to pave it, 0 to leave it.
    var cells = new TreeMap<Position, Part>();
    Box box = path.box(AT);
    for (long z = box.min().z(); z <= box.max().z(); z++) {
      for (long x = box.min().x(); x <= box.max().x(); x++) {
        if (solved.get() == 1) cells.put(new Position(x, box.min().y(), z), paving);
      }
    }
    return List.of(new Form.Cells(cells));
  }
}
