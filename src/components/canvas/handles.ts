export { TABLE_WIDTH as TABLE_NODE_WIDTH } from '../../core/layout/geometry'

/** Handle ids encode the column and the side: `<columnId>-l` or `<columnId>-r`. */
export const handleId = (columnId: string, side: 'l' | 'r') => `${columnId}-${side}`
export const columnIdFromHandle = (handle: string) => handle.slice(0, -2)
