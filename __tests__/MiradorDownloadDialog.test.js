import { getCanvas } from 'mirador';
import miradorDownloadDialog from '../src/MiradorDownloadDialog';
import { fireEvent, render, screen } from './test-utils';

/** Utility function to wrap  */
function createWrapper(props) {
  return render(
    <miradorDownloadDialog.component
      canvasLabel={(label) => label || 'My Canvas Title'}
      canvases={[]}
      classes={{}}
      closeDialog={() => {}}
      containerId="container-123"
      imageServices={() => []}
      manifest={{ getRenderings: () => undefined, getSequences: () => [] }}
      open
      t={(k) => k}
      viewType="single"
      windowId="wid123"
      {...props}
    />,
  );
}

describe('Dialog', () => {
  it('does not render content when the open prop is false', () => {
    createWrapper({ open: false });
    expect(screen.queryByTestId('dialog-content')).not.toBeInTheDocument();
  });

  it('renders a CanvasDownloadLinks component with headings for each canvas', () => {
    const mockCanvas = (id) => ({
      id,
      getHeight: () => 4000,
      getWidth: () => 1000,
      getRenderings: () => [],
      getCanonicalImageUri: () => 'https://example.com/iiif/abc123/full/9000,/0/default.jpg',
    });
    createWrapper({ canvases: [mockCanvas('abc123'), mockCanvas('xyz321')] });

    const headings = screen.getAllByRole('heading');
    const headingAbc = headings.find((heading) => heading.textContent === 'abc123');
    expect(headingAbc).toBeInTheDocument();
    expect(headingAbc.tagName).toBe('H3');

    const headingXyz = headings.find((heading) => heading.textContent === 'xyz321');
    expect(headingXyz).toBeInTheDocument();
    expect(headingXyz.tagName).toBe('H3');
  });

  it('calls the closeDialog function when the close button is clicked', async () => {
    const closeDialog = vi.fn();
    createWrapper({ closeDialog });
    const closeButton = await screen.findByText(/mirador-dl-plugin\.close/);
    fireEvent.click(closeButton);
    expect(closeDialog).toHaveBeenCalled();
  });

  describe('ManifestDownloadLinks', () => {
    it('does not render when there are no manifest renderings', () => {
      createWrapper();
      const manifestLinksHeading = screen.queryByText('Other download options');
      expect(manifestLinksHeading).not.toBeInTheDocument();
    });

    it('renders when the default sequence contains renderings', () => {
      const rendering = { id: '', getLabel: () => ({ getValue: () => 'Rendering from sequence' }), getFormat: () => {} };
      createWrapper({
        manifest: {
          getRenderings: () => undefined,
          getSequences: () => [
            {
              getRenderings: () => [rendering],
            },
          ],
        },
      });
      const manifestLinksHeading = screen.queryByText('mirador-dl-plugin.other_download');
      expect(manifestLinksHeading).toBeInTheDocument();
      const manifestLinks = screen.queryByText('Rendering from sequence');
      expect(manifestLinks).toBeInTheDocument();
    });

    it('renders when the manifest contains renderings', () => {
      const rendering = { id: '', getLabel: () => ({ getValue: () => 'Rendering from manifest' }), getFormat: () => {} };
      createWrapper({
        manifest: {
          getRenderings: () => [rendering],
          getSequences: () => undefined,
        },
      });
      const manifestLinksHeading = screen.queryByText('mirador-dl-plugin.other_download');
      expect(manifestLinksHeading).toBeInTheDocument();
      const manifestLinks = screen.queryByText('Rendering from manifest');
      expect(manifestLinks).toBeInTheDocument();
    });
  });
});

describe('mapStateToProps', () => {
  const state = {
    infoResponses: {
      'https://example.com/image/iiif/abc123_0001': {
        json: {
          width: 2579,
          height: 3638,
          sizes: [
            {
              width: 81,
              height: 114,
            },
            {
              width: 161,
              height: 227,
            },
            {
              width: 322,
              height: 455,
            },
            {
              width: 645,
              height: 909,
            },
            {
              width: 1290,
              height: 1819,
            },
            {
              width: 2579,
              height: 3638,
            },
          ],
        },
      },
    },
    manifests: {
      'http://example.com/abc123/iiif/manifest': {
        json: {
          '@type': 'sc:Manifest',
          sequences: [
            {
              canvases: [
                {
                  '@id': 'http://example.com/abc123/canvas/0',
                  images: [
                    {
                      resource: {
                        service: {
                          '@id': 'https://example.com/image/iiif/abc123_0001',
                          profile: 'http://iiif.io/api/image/2/level1.json',
                        },
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
    windows: {
      'window-abc123': {
        manifestId: 'http://example.com/abc123/iiif/manifest',
      },
    },
    windowDialogs: {},
    config: {},
  };
  const props = { windowId: 'window-abc123' };
  const mapStateToProps = miradorDownloadDialog.mapStateToProps(state, props);

  it('offers each distinct image service from choices and annotations once per canvas', () => {
    const canvasId = 'http://example.com/abc123/canvas/0';
    const service = (id) => ({
      '@id': id,
      profile: 'http://iiif.io/api/image/2/level1.json',
    });
    const response = (id) => ({
      json: { ...service(id), '@context': 'http://iiif.io/api/image/2/context.json', width: 800, height: 600 },
    });
    const first = 'https://example.com/first';
    const second = 'https://example.com/second';
    const third = 'https://example.com/third';
    const pending = 'https://example.com/pending';
    const multi = structuredClone(state);
    const canvas = multi.manifests[state.windows[props.windowId].manifestId].json.sequences[0].canvases[0];
    canvas.images = [
      {
        resource: {
          '@type': 'oa:Choice',
          default: { service: service(first) },
          item: [{ label: 'Infrared', service: service(second) }],
        },
      },
      { resource: { service: service(third) } },
      { resource: { service: service(first) } },
      { resource: { service: service(pending) } },
    ];
    multi.infoResponses = {
      [first]: response(first),
      [second]: { json: { ...response(second).json, sizes: [{ width: 400, height: 300 }] } },
      [third]: response(third),
      [pending]: { ...response(pending), isFetching: true },
    };
    createWrapper({
      ...miradorDownloadDialog.mapStateToProps(multi, props),
      canvases: [getCanvas(multi, { ...props, canvasId })],
      canvasLabel: () => 'Page one',
      open: true,
      viewType: 'book',
    });

    expect(screen.getByRole('heading', { name: 'Page one' })).toBeInTheDocument();
    expect(screen.getByText('Infrared')).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      `${first}/full/full/0/default.jpg?download=true`,
      `${second}/full/400,/0/default.jpg?download=true`,
      `${third}/full/full/0/default.jpg?download=true`,
    ]);
  });

  describe('imageServices', () => {
    it('fetches the correct info response for the given canvas ID', () => {
      const canvas = getCanvas(state, { ...props, canvasId: 'http://example.com/abc123/canvas/0' });
      expect(mapStateToProps.imageServices(canvas)[0].infoResponse.json.sizes).toHaveLength(6);
    });
  });
});
